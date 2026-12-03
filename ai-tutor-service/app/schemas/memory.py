from typing import List, Literal, Optional
from pydantic import BaseModel, Field


MemoryType = Literal[
    "doubt",
    "mistake",
    "solved_problem",
    "concept_understood",
    "preference",
    "session_summary",
]
MemoryStatus = Literal["active", "resolved", "archived"]


class MemoryItemCreate(BaseModel):
    memory_type: MemoryType = "doubt"
    subject: str = Field(default="General", max_length=80)
    concept_slug: Optional[str] = None
    summary: str = Field(..., min_length=2, max_length=500)
    details: str = Field(default="", max_length=2000)


class MemoryItemUpdate(BaseModel):
    summary: Optional[str] = Field(default=None, min_length=2, max_length=500)
    details: Optional[str] = Field(default=None, max_length=2000)
    status: Optional[MemoryStatus] = None
    subject: Optional[str] = Field(default=None, max_length=80)


class MemorySettingsUpdate(BaseModel):
    memory_enabled: bool


class MemoryItemOut(BaseModel):
    id: str
    memory_type: MemoryType
    status: MemoryStatus
    subject: str
    concept_id: Optional[str] = None
    summary: str
    details: str = ""
    created_at: str
    updated_at: str


class ConceptMasteryOut(BaseModel):
    concept_id: str
    slug: str
    name: str
    subject: str
    bkt_mastery: float
    xgb_mastery: Optional[float] = None
    active_model: str
    attempts: int
    correct_attempts: int
    hints_used: int
    streak: int
    next_review_at: Optional[str] = None
    status: Literal["weak", "learning", "mastered"]
