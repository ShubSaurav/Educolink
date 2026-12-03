from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field
from .visualization import VisualizationSpec


PedagogicalStage = Literal[
    "diagnose",
    "explain",
    "guide_step",
    "hint",
    "check_understanding",
    "summarize",
    "practice",
    "refuse_insufficient_evidence",
]


class TeachingStep(BaseModel):
    step_number: int = Field(..., ge=1)
    title: str = Field(..., min_length=1, max_length=120)
    explanation: str = Field(..., min_length=1, max_length=1500)
    key_takeaway: str = Field(default="", max_length=300)


class Citation(BaseModel):
    chunk_id: str
    document_id: str
    document_title: str
    page_number: int = 1
    section_heading: str = ""
    scope: Literal["shared", "private"] = "shared"
    relevance_score: float = 0.0
    excerpt: str = Field(..., max_length=600)


class MemoryLink(BaseModel):
    memory_id: str
    memory_type: str
    summary: str
    similarity: float = 0.0
    relationship_reason: str = ""


class TutorChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=4000)
    subject: str = Field(default="General", max_length=80)
    language: Literal["auto", "english", "hindi", "hinglish"] = "auto"
    mode: Literal["socratic", "guided", "practice", "revision"] = "socratic"
    require_citations: bool = False
    reveal_answer: bool = False
    hints_used: int = Field(default=0, ge=0, le=20)
    time_spent_sec: int = Field(default=0, ge=0, le=7200)


class TutorPlanOutput(BaseModel):
    tutor_reply: str = Field(..., min_length=1, max_length=4000)
    subject: str = Field(default="General")
    topic: str = Field(default="General")
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    pedagogical_stage: PedagogicalStage = "guide_step"
    teaching_steps: List[TeachingStep] = Field(default_factory=list)
    current_step: int = Field(default=1, ge=1)
    total_steps: int = Field(default=1, ge=1)
    socratic_question: Optional[str] = None
    progressive_hints: List[str] = Field(default_factory=list)
    visualization_spec: Optional[VisualizationSpec] = None
    citations: List[Citation] = Field(default_factory=list)
    memory_links: List[MemoryLink] = Field(default_factory=list)
    learning_objectives: List[str] = Field(default_factory=list)
    recommended_next_questions: List[str] = Field(default_factory=list)


class TutorTurnResponse(BaseModel):
    session_id: str
    turn_id: str
    detected_language: str
    classified_intent: str
    classified_subject: str
    classifier_confidence: float
    knowledge_model_used: str = "bkt_baseline"
    concept_mastery_pct: int = 25
    plan: TutorPlanOutput
    provider_used: str
    model_used: str
    tokens_in: int = 0
    tokens_out: int = 0
    estimated_cost_usd: float = 0.0
    quota_warning: Optional[str] = None


class CreateSessionRequest(BaseModel):
    title: str = Field(default="New AI Tutor Session", max_length=160)
    subject: str = Field(default="General", max_length=80)
    language: Literal["auto", "english", "hindi", "hinglish"] = "auto"


class LearningEventRequest(BaseModel):
    session_id: Optional[str] = None
    turn_id: Optional[str] = None
    event_type: Literal[
        "question_asked",
        "concept_explained",
        "hint_requested",
        "hint_viewed",
        "step_advanced",
        "check_answered",
        "misconception_detected",
        "problem_solved",
        "answer_revealed",
        "visualization_interacted",
        "voice_barge_in",
        "session_completed",
    ]
    subject: str = "General"
    concept_slug: Optional[str] = None
    is_correct: Optional[bool] = None
    hints_used: int = Field(default=0, ge=0, le=50)
    time_spent_sec: int = Field(default=0, ge=0, le=7200)
    payload: Dict[str, Any] = Field(default_factory=dict)


class FeedbackRequest(BaseModel):
    turn_id: str
    rating: int = Field(..., ge=1, le=5)
    helpful_viz: Optional[bool] = None
    understood_concept: Optional[bool] = None
    comment: str = Field(default="", max_length=1000)
