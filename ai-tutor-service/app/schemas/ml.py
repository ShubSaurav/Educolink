from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ClassifyQuestionRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)


class ClassifyQuestionResponse(BaseModel):
    intent: str
    subject: str
    confidence: float
    model_version: str
    probabilities: Dict[str, float] = Field(default_factory=dict)


class KnowledgePredictRequest(BaseModel):
    concept_slug: str
    attempts: int = Field(default=1, ge=0)
    correct_attempts: int = Field(default=0, ge=0)
    hints_used: int = Field(default=0, ge=0)
    time_spent_sec: int = Field(default=30, ge=0)
    streak: int = Field(default=0, ge=0)
    recent_accuracy: float = Field(default=0.5, ge=0.0, le=1.0)
    prereq_mastery: float = Field(default=0.5, ge=0.0, le=1.0)
    days_since_last: float = Field(default=1.0, ge=0.0)


class KnowledgePredictResponse(BaseModel):
    concept_slug: str
    bkt_mastery: float
    p_next_correct: float
    active_model: str
    gated_models_status: Dict[str, str] = Field(default_factory=dict)


class RecommendQuestionsResponse(BaseModel):
    student_id: str
    weak_concepts: List[Dict] = Field(default_factory=list)
    recommendations: List[Dict] = Field(default_factory=list)
    ranker_version: str
