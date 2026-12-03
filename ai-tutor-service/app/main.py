import json
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, Optional
from fastapi import Depends, FastAPI, File, Form, HTTPException, Response, UploadFile, status
from fastapi.responses import PlainTextResponse, StreamingResponse
from .config import get_settings
from .db.postgres import get_db, utc_now_iso
from .db.redis_client import get_state_store
from .llm.budget import QuotaExceededError, get_daily_usage
from .llm.planner import TeachingPlanner
from .logging_metrics import get_logger, metrics, new_request_id, now_ms
from .memory.adaptive import get_student_learning_profile, update_concept_mastery
from .memory.events import record_learning_event
from .memory.service import (
    clear_all_memory,
    create_memory_item,
    delete_memory_item,
    is_memory_enabled,
    list_memory_items,
    set_memory_enabled,
    update_memory_item,
)
from .ml.inference import get_ml_service
from .rag.embeddings import get_embedding_service
from .rag.ingestion import create_document_record, sanitize_filename, validate_uploaded_file
from .rag.knowledge_graph import get_full_concept_graph, match_concept_from_text, seed_concept_graph
from .rag.seed_shared_kb import seed_shared_knowledge_base
from .schemas.memory import MemoryItemCreate, MemoryItemUpdate, MemorySettingsUpdate
from .schemas.ml import ClassifyQuestionRequest, KnowledgePredictRequest
from .schemas.tutor import CreateSessionRequest, FeedbackRequest, LearningEventRequest, TutorChatRequest
from .schemas.visualization import validate_visualization_spec
from .security import hash_student_id, verify_internal_request
from .visualizations.manim_templates import check_manim_availability
from .voice.adapter import VoiceProviderAdapter
from .voice.livekit_worker import barge_in_controller
from .workers.tasks import enqueue_ingestion_job

logger = get_logger("main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    db = get_db(settings)
    embedder = get_embedding_service(settings)
    if embedder.dimension != settings.embedding_dimension:
        raise RuntimeError("Embedding model dimension mismatch")
    db.validate_pgvector_compatibility()
    seed_concept_graph(db=db)
    seed_shared_knowledge_base(db=db, embedder=embedder)
    get_ml_service()
    logger.info("AI Tutor microservice started", extra={"extra_fields": {"db_backend": db.backend_type, "embed_dim": embedder.dimension}})
    yield


app = FastAPI(title="EducoLink AI Tutor Service", version="1.0.0", lifespan=lifespan)


@app.get("/health/live")
def health_live() -> Dict[str, Any]:
    return {"ok": True, "service": "educolink-ai-tutor", "status": "live"}


@app.get("/health/ready")
def health_ready(response: Response) -> Dict[str, Any]:
    settings = get_settings()
    db = get_db(settings)
    store = get_state_store(settings)
    embedder = get_embedding_service(settings)
    ml = get_ml_service()

    db_ok = db.ping()
    redis_ok = store.ping()
    pgvec_info = db.validate_pgvector_compatibility()
    ready = db_ok and redis_ok and pgvec_info.get("compatible", False)
    if not ready:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return {
        "ok": ready,
        "storage_backend": db.backend_type,
        "redis_mode": store.mode,
        "embedding_model": embedder.model_name,
        "embedding_dimension": embedder.dimension,
        "embedding_backend": embedder.backend,
        "ml_classifiers_loaded": ml.is_loaded(),
        "manim": check_manim_availability(),
    }


@app.get("/metrics", response_class=PlainTextResponse)
def prometheus_metrics() -> str:
    return metrics.render_prometheus()


# ── Tutor Sessions & Conversational Turns ────────────────────────────────────

@app.get("/tutor/sessions")
def list_sessions(student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    rows = db.fetchall(
        "SELECT id, title, subject, language, difficulty, is_archived, created_at, updated_at FROM tutor_sessions WHERE student_id = %s ORDER BY updated_at DESC LIMIT 50",
        (student_id,),
    )
    return {"sessions": rows}


@app.post("/tutor/sessions")
def create_session(req: CreateSessionRequest, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    sid = str(uuid.uuid4())
    now = utc_now_iso()
    db.execute(
        "INSERT INTO tutor_sessions (id, student_id, title, subject, language, created_at, updated_at) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        (sid, student_id, req.title, req.subject, req.language, now, now),
    )
    return {"session": {"id": sid, "title": req.title, "subject": req.subject, "language": req.language, "created_at": now, "updated_at": now}}


@app.get("/tutor/sessions/{session_id}")
def get_session_detail(session_id: str, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    session = db.fetchone("SELECT * FROM tutor_sessions WHERE id = %s AND student_id = %s", (session_id, student_id))
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    turns = db.fetchall("SELECT * FROM tutor_turns WHERE session_id = %s AND student_id = %s ORDER BY created_at ASC", (session_id, student_id))
    for t in turns:
        for field in ("teaching_steps", "progressive_hints", "visualization_spec", "citations", "memory_links"):
            if isinstance(t.get(field), str):
                try:
                    t[field] = json.loads(t[field])
                except Exception:
                    pass
    return {"session": session, "turns": turns}


@app.delete("/tutor/sessions/{session_id}")
def delete_session(session_id: str, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    existing = db.fetchone("SELECT id FROM tutor_sessions WHERE id = %s AND student_id = %s", (session_id, student_id))
    if not existing:
        raise HTTPException(status_code=404, detail="Session not found")
    db.execute("DELETE FROM tutor_sessions WHERE id = %s AND student_id = %s", (session_id, student_id))
    return {"ok": True}


@app.post("/tutor/chat")
async def tutor_chat(req: TutorChatRequest, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    t0 = now_ms()
    req_id = new_request_id()
    planner = TeachingPlanner()
    try:
        res = await planner.handle_turn(student_id, req)
        latency = now_ms() - t0
        metrics.inc("ai_tutor_turns_total")
        metrics.observe_latency("tutor_chat", latency)
        logger.info("Tutor turn completed", extra={"extra_fields": {"request_id": req_id, "student": hash_student_id(student_id), "latency_ms": round(latency, 1), "provider": res.provider_used}})
        return res.model_dump(by_alias=True)
    except QuotaExceededError as qe:
        raise HTTPException(status_code=429, detail={"message": str(qe), "usage": qe.usage}) from qe


@app.post("/tutor/chat/stream")
async def tutor_chat_stream(req: TutorChatRequest, student_id: str = Depends(verify_internal_request)):
    planner = TeachingPlanner()

    async def event_stream():
        try:
            res = await planner.handle_turn(student_id, req)
            data = res.model_dump(by_alias=True)
            yield f"event: meta\ndata: {json.dumps({'session_id': data['session_id'], 'turn_id': data['turn_id'], 'classified_intent': data['classified_intent'], 'classified_subject': data['classified_subject'], 'provider_used': data['provider_used']})}\n\n"
            words = data["plan"]["tutor_reply"].split(" ")
            chunk = []
            for w in words:
                chunk.append(w)
                if len(chunk) >= 6:
                    yield f"event: token\ndata: {json.dumps({'text': ' '.join(chunk) + ' '})}\n\n"
                    chunk = []
            if chunk:
                yield f"event: token\ndata: {json.dumps({'text': ' '.join(chunk)})}\n\n"
            yield f"event: plan\ndata: {json.dumps(data)}\n\n"
            yield "event: done\ndata: {}\n\n"
        except QuotaExceededError as qe:
            yield f"event: error\ndata: {json.dumps({'message': str(qe), 'status': 429})}\n\n"
        except Exception as exc:
            yield f"event: error\ndata: {json.dumps({'message': str(exc)})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.post("/tutor/events")
def log_learning_event(req: LearningEventRequest, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    concept = match_concept_from_text(req.concept_slug or req.subject, subject=req.subject, db=db)
    concept_id = concept["id"] if concept else None
    event_id = record_learning_event(
        student_id=student_id,
        event_type=req.event_type,
        subject=req.subject,
        concept_id=concept_id,
        session_id=req.session_id,
        turn_id=req.turn_id,
        is_correct=req.is_correct,
        hints_used=req.hints_used,
        time_spent_sec=req.time_spent_sec,
        payload=req.payload,
        db=db,
    )
    mastery = None
    if concept_id and req.is_correct is not None:
        mastery = update_concept_mastery(student_id, concept_id, req.is_correct, hints_used=req.hints_used, db=db)
    return {"ok": True, "event_id": event_id, "mastery": mastery}


@app.post("/tutor/feedback")
def submit_feedback(req: FeedbackRequest, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    fid = str(uuid.uuid4())
    hv = req.helpful_viz if db.backend_type == "postgres_pgvector" else (None if req.helpful_viz is None else int(req.helpful_viz))
    uc = req.understood_concept if db.backend_type == "postgres_pgvector" else (None if req.understood_concept is None else int(req.understood_concept))
    db.execute(
        "INSERT INTO feedback_records (id, student_id, turn_id, rating, helpful_viz, understood_concept, comment, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
        (fid, student_id, req.turn_id, req.rating, hv, uc, req.comment, utc_now_iso()),
    )
    return {"ok": True, "feedback_id": fid}


# ── Academic RAG Documents (Shared Read-Only + Private Student Uploads) ──────

@app.get("/tutor/documents")
def list_documents(student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    rows = db.fetchall(
        """
        SELECT id, scope, owner_id, title, subject, filename, page_count, ingestion_status, ocr_used, created_at
        FROM documents
        WHERE scope = 'shared' OR owner_id = %s
        ORDER BY scope ASC, created_at DESC
        """,
        (student_id,),
    )
    return {"documents": rows}


@app.post("/tutor/documents/upload")
async def upload_private_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    subject: str = Form(default="General"),
    student_id: str = Depends(verify_internal_request),
) -> Dict[str, Any]:
    settings = get_settings()
    raw = await file.read()
    try:
        mime_type = validate_uploaded_file(raw, file.filename or "notes.pdf", max_mb=settings.tutor_max_upload_mb)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve)) from ve

    doc = create_document_record(
        scope="private",
        owner_id=student_id,
        title=title or (file.filename or "Uploaded Study Notes"),
        subject=subject,
        filename=file.filename or "notes.pdf",
        content=raw,
        mime_type=mime_type,
    )
    safe_name = sanitize_filename(file.filename or "notes.pdf")
    dest_dir = Path(settings.tutor_upload_dir) / student_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    file_path = dest_dir / f"{doc['id']}_{safe_name}"
    file_path.write_bytes(raw)

    job_status = enqueue_ingestion_job(doc["id"], str(file_path), mime_type, subject, "private", student_id)
    updated = get_db().fetchone("SELECT * FROM documents WHERE id = %s", (doc["id"],))
    return {"document": updated, "job_status": job_status}


@app.delete("/tutor/documents/{doc_id}")
def delete_private_document(doc_id: str, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    db = get_db()
    doc = db.fetchone("SELECT id, scope, owner_id FROM documents WHERE id = %s", (doc_id,))
    if not doc or doc["scope"] != "private" or doc["owner_id"] != student_id:
        raise HTTPException(status_code=404, detail="Private document not found or cannot delete shared material")
    db.execute("DELETE FROM documents WHERE id = %s AND owner_id = %s", (doc_id, student_id))
    return {"ok": True}


# ── Student Memory Controls & Learning Profile ───────────────────────────────

@app.get("/tutor/memory/settings")
def get_memory_settings(student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    return {"student_id": student_id, "memory_enabled": is_memory_enabled(student_id)}


@app.patch("/tutor/memory/settings")
def update_memory_settings(req: MemorySettingsUpdate, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    return set_memory_enabled(student_id, req.memory_enabled)


@app.get("/tutor/memory")
def get_memories(
    memory_type: Optional[str] = None,
    subject: Optional[str] = None,
    student_id: str = Depends(verify_internal_request),
) -> Dict[str, Any]:
    items = list_memory_items(student_id, memory_type=memory_type, subject=subject)
    return {"memory_enabled": is_memory_enabled(student_id), "items": items}


@app.post("/tutor/memory")
def add_memory(req: MemoryItemCreate, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    created = create_memory_item(
        student_id=student_id,
        memory_type=req.memory_type,
        subject=req.subject,
        summary=req.summary,
        details=req.details,
        respect_opt_out=False,
    )
    return {"item": created}


@app.patch("/tutor/memory/{memory_id}")
def edit_memory(memory_id: str, req: MemoryItemUpdate, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    updated = update_memory_item(
        student_id=student_id,
        memory_id=memory_id,
        summary=req.summary,
        details=req.details,
        status=req.status,
        subject=req.subject,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Memory item not found")
    return {"item": updated}


@app.delete("/tutor/memory/{memory_id}")
def remove_memory(memory_id: str, student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    ok = delete_memory_item(student_id, memory_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Memory item not found")
    return {"ok": True}


@app.delete("/tutor/memory")
def wipe_memory(student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    deleted = clear_all_memory(student_id)
    return {"ok": True, "deleted_count": deleted}


@app.get("/tutor/profile")
def get_learning_profile(student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    profile = get_student_learning_profile(student_id)
    graph = get_full_concept_graph(student_id)
    recs = get_ml_service().recommend_for_student(student_id, top_k=5)
    usage = get_daily_usage(student_id)
    settings = get_settings()
    return {
        **profile,
        "concept_graph": graph,
        "recommendations": recs["recommendations"],
        "ranker_version": recs["ranker_version"],
        "usage_quota": {
            **usage,
            "daily_token_budget": settings.daily_token_budget_per_user,
            "daily_request_limit": settings.daily_request_limit_per_user,
            "daily_cost_limit_usd": settings.daily_cost_usd_limit_per_user,
        },
    }


# ── ML Inference & Visualization Schema Validation ───────────────────────────

@app.post("/tutor/ml/classify")
def ml_classify(req: ClassifyQuestionRequest, _student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    return get_ml_service().classify_question(req.text)


@app.post("/tutor/ml/knowledge-predict")
def ml_knowledge_predict(req: KnowledgePredictRequest, _student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    return get_ml_service().predict_knowledge(
        concept_slug=req.concept_slug,
        attempts=req.attempts,
        correct_attempts=req.correct_attempts,
        hints_used=req.hints_used,
        db=get_db(),
    )


@app.post("/tutor/visualizations/validate")
def validate_viz(payload: Dict[str, Any], _student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    try:
        spec = validate_visualization_spec(payload)
        return {"valid": True, "spec": spec.model_dump(by_alias=True) if spec else None}
    except Exception as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


# ── Voice Status, Transcribe, TTS & Barge-In Interruption ────────────────────

@app.get("/tutor/voice/status")
def voice_status(_student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    return VoiceProviderAdapter().get_voice_capabilities()


@app.post("/tutor/voice/interrupt")
def voice_interrupt(payload: Dict[str, str], student_id: str = Depends(verify_internal_request)) -> Dict[str, Any]:
    session_id = str(payload.get("session_id") or "").strip()
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id is required")
    cancelled = barge_in_controller.interrupt(session_id=session_id, student_id=student_id)
    return {"ok": True, "interrupted": True, "cancelled_inflight": cancelled}
