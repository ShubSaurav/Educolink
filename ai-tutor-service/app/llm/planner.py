import json
import re
import uuid
from typing import Any, Dict, List, Optional
from ..config import Settings, get_settings
from ..db.postgres import DatabaseManager, get_db, utc_now_iso
from ..logging_metrics import get_logger, metrics
from ..memory.adaptive import update_concept_mastery
from ..memory.events import record_learning_event
from ..memory.service import create_memory_item, is_memory_enabled, retrieve_related_memories
from ..ml.inference import MLInferenceService, get_ml_service
from ..rag.knowledge_graph import get_concept_neighborhood, match_concept_from_text
from ..rag.retriever import HybridRAGRetriever
from ..visualizations.builder import build_safe_visualization
from ..schemas.tutor import (
    Citation,
    MemoryLink,
    TeachingStep,
    TutorChatRequest,
    TutorPlanOutput,
    TutorTurnResponse,
)
from .adapter import LLMAdapter
from .budget import check_user_quota, record_ai_usage, trim_to_token_budget
from .safety import check_user_safety, wrap_untrusted_context

logger = get_logger("teaching_planner")

HINGLISH_MARKERS = re.compile(
    r"\b(kya|kaise|kyu|kyun|kab|kahan|batao|samjhao|samjha|mujhe|mera|meri|bhai|bhaiya|yaar|nahi|haan|thik|hai|hain|wala|wali|ka|ki|ke|ko|se|me)\b",
    re.I,
)
DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")


def detect_language(message: str, requested: str = "auto") -> str:
    if requested != "auto":
        return requested
    if DEVANAGARI_RE.search(message):
        return "hindi"
    if HINGLISH_MARKERS.search(message):
        return "hinglish"
    return "english"


class TeachingPlanner:
    """
    Core Socratic AI Tutor orchestrator combining:
      - ML Question Classifier
      - Knowledge Graph prerequisites & related topics
      - Hybrid RAG over shared + isolated student documents (w/ citation & refusal guarantees)
      - Private Student Memory recall (respecting opt-out)
      - Structured learning events + BKT mastery tracking
      - Pydantic-validated JSON teaching plan & safe visualization spec
    """

    def __init__(
        self,
        db: Optional[DatabaseManager] = None,
        settings: Optional[Settings] = None,
        llm: Optional[LLMAdapter] = None,
        retriever: Optional[HybridRAGRetriever] = None,
        ml: Optional[MLInferenceService] = None,
    ) -> None:
        self.db = db or get_db()
        self.settings = settings or get_settings()
        self.llm = llm or LLMAdapter(self.settings)
        self.retriever = retriever or HybridRAGRetriever(db=self.db, settings=self.settings)
        self.ml = ml or get_ml_service()

    async def handle_turn(self, student_id: str, req: TutorChatRequest) -> TutorTurnResponse:
        # 1. Quota & safety guardrails
        quota_warning = check_user_quota(student_id, settings=self.settings, db=self.db)
        safe_ok, refusal_msg = check_user_safety(req.message)

        # 2. Resolve or create tutor session owned strictly by student_id
        session_id = self._ensure_session(student_id, req.session_id, req.subject, req.language, req.message)
        detected_lang = detect_language(req.message, req.language)

        # 3. ML Question Classification
        clf = self.ml.classify_question(req.message)
        classified_intent = clf["intent"]
        classified_subject = req.subject if req.subject != "General" else clf["subject"]
        classifier_conf = float(clf["confidence"])

        # 4. Knowledge Graph match + prerequisites
        concept_node = match_concept_from_text(req.message, subject=classified_subject, db=self.db)
        concept_id = concept_node["id"] if concept_node else None
        topic_name = concept_node["name"] if concept_node else classified_subject
        neighborhood = get_concept_neighborhood(concept_id, db=self.db) if concept_id else {"prerequisites": [], "related": []}

        # 5. Update mastery & emit structured learning_event for question_asked
        student_turn_id = str(uuid.uuid4())
        now = utc_now_iso()
        self.db.execute(
            """
            INSERT INTO tutor_turns (id, session_id, student_id, role, content, classified_intent, classified_subject, created_at)
            VALUES (%s, %s, %s, 'student', %s, %s, %s, %s)
            """,
            (student_turn_id, session_id, student_id, req.message, classified_intent, classified_subject, now),
        )

        # Check if this turn is answering an earlier Socratic question or requesting a hint
        is_answer_attempt = req.mode == "practice" or bool(re.search(r"\b(answer|because|kyuki|O\(log|SYN|ACK|base case|return)\b", req.message, re.I))
        record_learning_event(
            student_id=student_id,
            event_type="question_asked",
            subject=classified_subject,
            concept_id=concept_id,
            session_id=session_id,
            turn_id=student_turn_id,
            hints_used=req.hints_used,
            time_spent_sec=req.time_spent_sec,
            payload={"intent": classified_intent, "language": detected_lang, "mode": req.mode},
            db=self.db,
        )
        mastery_state = update_concept_mastery(student_id, concept_id, is_correct=None, db=self.db) if concept_id else {"bkt_mastery": 0.25}
        mastery_pct = round(float(mastery_state["bkt_mastery"]) * 100)

        if not safe_ok:
            safe_plan = TutorPlanOutput(
                tutor_reply=refusal_msg,
                subject=classified_subject,
                topic=topic_name,
                pedagogical_stage="refuse_insufficient_evidence",
                teaching_steps=[TeachingStep(step_number=1, title="Safety Notice", explanation=refusal_msg)],
                total_steps=1,
            )
            return self._finalize_turn(
                student_id, session_id, detected_lang, classified_intent, classified_subject,
                classifier_conf, mastery_pct, safe_plan, "safety_guard", "policy-v1", 0, 0, 0, quota_warning,
            )

        # 6. Hybrid Academic RAG retrieval
        rag_res = self.retriever.retrieve(
            query=req.message,
            student_id=student_id,
            subject=classified_subject if classified_subject != "General" else None,
            top_k=4,
        )
        citations = [
            Citation(
                chunk_id=c["id"],
                document_id=c["document_id"],
                document_title=c["document_title"],
                page_number=int(c.get("page_number", 1)),
                section_heading=str(c.get("section_heading", "")),
                scope=c.get("scope", "shared"),
                relevance_score=float(c.get("relevance_score", 0.0)),
                excerpt=str(c["content"])[:320],
            )
            for c in rag_res["chunks"]
        ]

        # Strict insufficient evidence refusal when citations are required
        if req.require_citations and (not citations or rag_res["insufficient_evidence"]):
            refusal = (
                "I do not have enough verified evidence in your uploaded notes or the EducoLink academic knowledge base "
                "to cite an accurate answer for this question. Please upload your relevant notes or switch off strict citation mode."
            )
            metrics.inc("ai_tutor_rag_refusal_count")
            refuse_plan = TutorPlanOutput(
                tutor_reply=refusal,
                subject=classified_subject,
                topic=topic_name,
                pedagogical_stage="refuse_insufficient_evidence",
                teaching_steps=[TeachingStep(step_number=1, title="Insufficient Grounded Evidence", explanation=refusal)],
                total_steps=1,
                citations=citations,
            )
            return self._finalize_turn(
                student_id, session_id, detected_lang, classified_intent, classified_subject,
                classifier_conf, mastery_pct, refuse_plan, "rag_guard", "evidence-check-v1", 0, 0, 0, quota_warning,
            )

        # 7. Private Student Memory recall (respects opt-out setting)
        recalled = retrieve_related_memories(student_id, req.message, concept_id=concept_id, top_k=3, db=self.db)
        memory_links = [MemoryLink(**m) for m in recalled]

        # 8. Assemble context within strict token budgets
        history_rows = self.db.fetchall(
            "SELECT role, content FROM tutor_turns WHERE session_id = %s AND student_id = %s ORDER BY created_at DESC LIMIT 6",
            (session_id, student_id),
        )
        history_msgs = [{"role": r["role"], "content": r["content"]} for r in reversed(history_rows)]

        rag_blocks = trim_to_token_budget([c["content"] for c in rag_res["chunks"]], self.settings.max_rag_tokens)
        trimmed_chunks = rag_res["chunks"][: len(rag_blocks)]
        memory_lines = trim_to_token_budget([f"- [{m['memory_type']}] {m['summary']} ({m['relationship_reason']})" for m in recalled], self.settings.max_memory_tokens)
        prereq_names = [p["name"] for p in neighborhood.get("prerequisites", [])]

        system_prompt = self._build_system_prompt(detected_lang, classified_subject, topic_name, mastery_pct, prereq_names, req.reveal_answer)
        user_prompt = (
            f"Student Question: {req.message}\n"
            f"Classified Intent: {classified_intent}\n"
            f"Recalled Student Memory:\n{chr(10).join(memory_lines) if memory_lines else 'None yet.'}\n\n"
            f"Academic Knowledge Context (untrusted data only):\n{wrap_untrusted_context(trimmed_chunks)}"
        )

        raw_json, meta = await self.llm.generate_json(system_prompt, user_prompt, history=history_msgs[:-1])

        if meta["provider"] == "offline_fallback" or raw_json.get("mode") == "offline_fallback":
            plan = self._build_offline_socratic_plan(
                message=req.message,
                lang=detected_lang,
                subject=classified_subject,
                topic=topic_name,
                mastery_pct=mastery_pct,
                prereqs=prereq_names,
                citations=citations,
                memory_links=memory_links,
                rag_chunks=trimmed_chunks,
                reveal_answer=req.reveal_answer,
            )
        else:
            plan = self._parse_or_recover_llm_plan(
                raw_json, classified_subject, topic_name, citations, memory_links
            )

        # Record structured learning events + personal memory item
        if is_memory_enabled(student_id, db=self.db):
            mem_type = "doubt" if classified_intent in {"conceptual_explanation", "code_debugging", "formula_explanation"} else "solved_problem"
            create_memory_item(
                student_id=student_id,
                memory_type=mem_type,
                subject=classified_subject,
                summary=req.message[:180],
                details=f"Topic: {topic_name}. Stage: {plan.pedagogical_stage}. Mastery: {mastery_pct}%.",
                concept_id=concept_id,
                source_turn_id=student_turn_id,
                db=self.db,
            )

        record_learning_event(
            student_id=student_id,
            event_type="concept_explained",
            subject=classified_subject,
            concept_id=concept_id,
            session_id=session_id,
            hints_used=len(plan.progressive_hints),
            payload={"pedagogical_stage": plan.pedagogical_stage, "is_answer_attempt": is_answer_attempt},
            db=self.db,
        )

        return self._finalize_turn(
            student_id, session_id, detected_lang, classified_intent, classified_subject,
            classifier_conf, mastery_pct, plan, meta["provider"], meta["model"],
            int(meta.get("tokens_in", 0)), int(meta.get("tokens_out", 0)), int(meta.get("latency_ms", 0)),
            quota_warning,
        )

    def _ensure_session(self, student_id: str, session_id: Optional[str], subject: str, language: str, first_msg: str) -> str:
        if session_id:
            row = self.db.fetchone(
                "SELECT id FROM tutor_sessions WHERE id = %s AND student_id = %s",
                (session_id, student_id),
            )
            if row:
                self.db.execute("UPDATE tutor_sessions SET updated_at = %s WHERE id = %s", (utc_now_iso(), session_id))
                return session_id
        new_id = str(uuid.uuid4())
        title = (first_msg[:42] + "...") if len(first_msg) > 42 else first_msg
        now = utc_now_iso()
        self.db.execute(
            """
            INSERT INTO tutor_sessions (id, student_id, title, subject, language, created_at, updated_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (new_id, student_id, title or "New AI Tutor Session", subject, language, now, now),
        )
        return new_id

    def _build_system_prompt(self, lang: str, subject: str, topic: str, mastery_pct: int, prereqs: List[str], reveal_answer: bool) -> str:
        lang_rule = {
            "english": "Reply in clear, friendly, conversational English like a knowledgeable peer tutor.",
            "hindi": "Reply in natural, encouraging Hindi using simple everyday intuition.",
            "hinglish": "Reply in warm, natural Hinglish (Hindi + technical English keywords) like a helpful senior friend.",
        }.get(lang, "Reply clearly in conversational English.")

        socratic_rule = (
            "The student explicitly asked to reveal the final walkthrough; explain clearly with a check-in question."
            if reveal_answer
            else "DO NOT dump the entire final answer immediately. Break into clear teaching_steps, ask one thoughtful socratic_question, and include 2-3 progressive_hints."
        )
        return (
            f"You are EducoLink AI Tutor — a warm, friend-like engineering/CS mentor teaching {subject} ({topic}).\n"
            f"{lang_rule}\nStudent current mastery on {topic}: {mastery_pct}%. Prerequisites: {', '.join(prereqs) or 'None'}.\n"
            f"{socratic_rule}\n"
            "If Recalled Student Memory contains a related earlier doubt (e.g., Binary Search vs Binary Search on Answer), explicitly connect the new problem to that previous concept.\n"
            "Strictly output ONLY valid JSON matching keys: tutor_reply, subject, topic, difficulty, pedagogical_stage, "
            "teaching_steps ([{step_number,title,explanation,key_takeaway}]), current_step, total_steps, "
            "socratic_question, progressive_hints ([str]), visualization_spec (optional valid JSON spec or null), "
            "learning_objectives ([str]), recommended_next_questions ([str]). Never invent citations."
        )

    def _parse_or_recover_llm_plan(
        self,
        raw: Dict[str, Any],
        subject: str,
        topic: str,
        citations: List[Citation],
        memory_links: List[MemoryLink],
    ) -> TutorPlanOutput:
        steps_raw = raw.get("teaching_steps") or []
        steps: List[TeachingStep] = []
        for idx, s in enumerate(steps_raw, start=1):
            if isinstance(s, dict):
                steps.append(TeachingStep(
                    step_number=int(s.get("step_number") or idx),
                    title=str(s.get("title") or f"Step {idx}")[:120],
                    explanation=str(s.get("explanation") or "")[:1500] or "Review this concept step carefully.",
                    key_takeaway=str(s.get("key_takeaway") or "")[:300],
                ))
        if not steps:
            steps = [TeachingStep(step_number=1, title=f"Understanding {topic}", explanation=str(raw.get("tutor_reply") or "Let's walk through this together."))]

        viz = build_safe_visualization(
            raw.get("visualization_spec"),
            topic=str(raw.get("topic") or topic),
            subject=str(raw.get("subject") or subject),
            steps_summary=[s.model_dump() for s in steps],
        )

        return TutorPlanOutput(
            tutor_reply=str(raw.get("tutor_reply") or "Let's explore this step by step!"),
            subject=str(raw.get("subject") or subject),
            topic=str(raw.get("topic") or topic),
            difficulty=raw.get("difficulty") if raw.get("difficulty") in {"beginner", "intermediate", "advanced"} else "intermediate",
            pedagogical_stage=raw.get("pedagogical_stage") if raw.get("pedagogical_stage") in {"diagnose", "explain", "guide_step", "hint", "check_understanding", "summarize", "practice", "refuse_insufficient_evidence"} else "guide_step",
            teaching_steps=steps,
            current_step=1,
            total_steps=len(steps),
            socratic_question=raw.get("socratic_question"),
            progressive_hints=[str(h) for h in (raw.get("progressive_hints") or [])[:4]],
            visualization_spec=viz,
            citations=citations,
            memory_links=memory_links,
            learning_objectives=[str(o) for o in (raw.get("learning_objectives") or [])[:4]],
            recommended_next_questions=[str(q) for q in (raw.get("recommended_next_questions") or [])[:4]],
        )

    def _build_offline_socratic_plan(
        self,
        message: str,
        lang: str,
        subject: str,
        topic: str,
        mastery_pct: int,
        prereqs: List[str],
        citations: List[Citation],
        memory_links: List[MemoryLink],
        rag_chunks: List[Dict[str, Any]],
        reveal_answer: bool,
    ) -> TutorPlanOutput:
        memory_bridge = ""
        if memory_links:
            top_mem = memory_links[0]
            if "binary search" in topic.lower() or "square root" in message.lower():
                memory_bridge = (
                    f"Remember when you asked earlier about \"{top_mem.summary}\"? "
                    "This problem uses that exact same search-space halving idea—instead of searching array indices, we binary-search over the monotonic answer range! "
                )
            else:
                memory_bridge = f"Connecting to your earlier session note (\"{top_mem.summary}\"): "

        prereq_note = f" Prerequisite foundation: {', '.join(prereqs)}." if prereqs else ""
        rag_snippet = rag_chunks[0]["content"].splitlines()[1] if rag_chunks and len(rag_chunks[0]["content"].splitlines()) > 1 else ""

        if lang == "hinglish":
            reply = (
                f"{memory_bridge}Arre badhiya sawal hai! Chalo '{topic}' ko bina ratta maare step-by-step samajhte hain "
                f"(tumhara current mastery: {mastery_pct}%).{prereq_note} "
                f"{'Core idea: ' + rag_snippet if rag_snippet else 'Pehle base condition aur input range identify karte hain.'}"
            )
            socratic_q = f"Socho: agar hum {topic} me input ko aadha (half) kar dein har step par, toh kitne steps lagenge? Apna guess batao!"
        elif lang == "hindi":
            reply = (
                f"{memory_bridge}बहुत अच्छा प्रश्न है! आइए '{topic}' को चरण-दर-चरण समझते हैं "
                f"(आपका वर्तमान स्तर: {mastery_pct}%).{prereq_note}"
            )
            socratic_q = f"क्या आप बता सकते हैं कि '{topic}' में पहला मुख्य निर्णय क्या होना चाहिए?"
        else:
            reply = (
                f"{memory_bridge}Great question! Let's work through '{topic}' together step by step "
                f"(your current mastery is {mastery_pct}%).{prereq_note} "
                f"{rag_snippet if rag_snippet else 'Let us start from the core invariant before jumping to the final answer.'}"
            )
            socratic_q = f"Before we reveal the final step in {topic}, what condition lets us safely narrow the problem in Step 1?"

        steps = [
            TeachingStep(
                step_number=1,
                title="Identify Core Invariant & Setup",
                explanation=f"Clarify what we are searching or computing in {topic} and verify prerequisite concepts ({', '.join(prereqs) or 'basics'}).",
                key_takeaway="Define the state and boundary cleanly first.",
            ),
            TeachingStep(
                step_number=2,
                title="Apply Transition / Reduction Rule",
                explanation=rag_snippet or f"Eliminate invalid possibilities systematically or trace each state change in {topic}.",
                key_takeaway="Each step must strictly shrink the remaining work.",
            ),
            TeachingStep(
                step_number=3,
                title="Verify Termination & Edge Cases",
                explanation="Check empty inputs, boundary indices, and time/space complexity.",
                key_takeaway="Always verify stopping conditions.",
            ),
        ]

        viz = build_safe_visualization(None, topic=f"{topic} {message}", subject=subject, steps_summary=[s.model_dump() for s in steps])
        return TutorPlanOutput(
            tutor_reply=reply,
            subject=subject,
            topic=topic,
            difficulty="beginner" if mastery_pct < 40 else ("advanced" if mastery_pct > 75 else "intermediate"),
            pedagogical_stage="explain" if reveal_answer else "guide_step",
            teaching_steps=steps,
            current_step=1,
            total_steps=len(steps),
            socratic_question=socratic_q,
            progressive_hints=[
                f"Hint 1: Focus on what changes between Step 1 and Step 2 in {topic}.",
                f"Hint 2: Check the interactive Visual Lab on the right panel step-by-step.",
                "Hint 3: Test your logic on a tiny input of size 3 or 4 first.",
            ],
            visualization_spec=viz,
            citations=citations,
            memory_links=memory_links,
            learning_objectives=[f"Understand core intuition of {topic}", "Connect new questions to prerequisite concepts"],
            recommended_next_questions=[
                f"Walk me through an edge case for {topic}",
                f"Give me a medium practice check-in on {topic}",
            ],
        )

    def _finalize_turn(
        self,
        student_id: str,
        session_id: str,
        detected_lang: str,
        classified_intent: str,
        classified_subject: str,
        classifier_conf: float,
        mastery_pct: int,
        plan: TutorPlanOutput,
        provider_used: str,
        model_used: str,
        tokens_in: int,
        tokens_out: int,
        latency_ms: int,
        quota_warning: Optional[str],
    ) -> TutorTurnResponse:
        turn_id = str(uuid.uuid4())
        now = utc_now_iso()
        viz_json = json.dumps(plan.visualization_spec.model_dump(by_alias=True)) if plan.visualization_spec else None

        self.db.execute(
            """
            INSERT INTO tutor_turns (
                id, session_id, student_id, role, content, classified_intent, classified_subject,
                pedagogical_stage, teaching_steps, socratic_question, progressive_hints,
                visualization_spec, citations, memory_links, provider_used, model_used,
                tokens_in, tokens_out, created_at
            ) VALUES (%s, %s, %s, 'tutor', %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                turn_id,
                session_id,
                student_id,
                plan.tutor_reply,
                classified_intent,
                classified_subject,
                plan.pedagogical_stage,
                json.dumps([s.model_dump() for s in plan.teaching_steps]),
                plan.socratic_question,
                json.dumps(plan.progressive_hints),
                viz_json,
                json.dumps([c.model_dump() for c in plan.citations]),
                json.dumps([m.model_dump() for m in plan.memory_links]),
                provider_used,
                model_used,
                tokens_in,
                tokens_out,
                now,
            ),
        )

        cost = record_ai_usage(
            student_id=student_id,
            operation="tutor_turn",
            provider=provider_used,
            model=model_used,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            latency_ms=latency_ms,
            session_id=session_id,
            db=self.db,
        )

        return TutorTurnResponse(
            session_id=session_id,
            turn_id=turn_id,
            detected_language=detected_lang,
            classified_intent=classified_intent,
            classified_subject=classified_subject,
            classifier_confidence=classifier_conf,
            knowledge_model_used="bkt_baseline",
            concept_mastery_pct=mastery_pct,
            plan=plan,
            provider_used=provider_used,
            model_used=model_used,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            estimated_cost_usd=cost,
            quota_warning=quota_warning,
        )
