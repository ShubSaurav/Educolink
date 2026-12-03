import os
from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = Field(default="development")
    port: int = Field(default=8001)
    log_level: str = Field(default="INFO")

    # Internal gateway verification secret
    ai_tutor_internal_secret: str = Field(default="dev_internal_secret_change_in_production")

    # Database & Storage
    database_url: str = Field(default="")
    ai_tutor_storage_mode: str = Field(default="auto")  # auto | postgres | sqlite_dev
    sqlite_dev_path: str = Field(default=str(BASE_DIR / "data" / "ai_tutor_dev.db"))
    redis_url: str = Field(default="")

    # Configurable Embedding Model & pgvector Dimension Lock
    embedding_model_name: str = Field(default="sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
    embedding_dimension: int = Field(default=384, ge=64, le=4096)
    cross_encoder_model_name: str = Field(default="cross-encoder/ms-marco-MiniLM-L-6-v2")
    rag_min_evidence_score: float = Field(default=0.28, ge=0.0, le=1.0)

    # LLM Provider Configuration & Fallback Policy
    ai_tutor_provider_order: str = Field(default="gemini,openai,openai_compatible,offline_fallback")
    ai_tutor_timeout_seconds: float = Field(default=20.0, ge=2.0, le=120.0)

    gemini_api_key: str = Field(default="")
    gemini_model: str = Field(default="gemini-1.5-flash")

    openai_api_key: str = Field(default="")
    openai_model: str = Field(default="gpt-4o-mini")
    openai_base_url: str = Field(default="https://api.openai.com/v1")

    openai_compat_api_key: str = Field(default="")
    openai_compat_model: str = Field(default="deepseek-chat")
    openai_compat_base_url: str = Field(default="https://api.deepseek.com/v1")

    # Per-User AI Usage Quotas & Budgets
    daily_token_budget_per_user: int = Field(default=120000, ge=1000)
    daily_request_limit_per_user: int = Field(default=100, ge=1)
    daily_cost_usd_limit_per_user: float = Field(default=1.50, ge=0.01)
    daily_voice_seconds_limit: int = Field(default=1800, ge=60)

    # Context Token Caps
    max_system_tokens: int = Field(default=500)
    max_rag_tokens: int = Field(default=2200)
    max_memory_tokens: int = Field(default=600)
    max_history_tokens: int = Field(default=1800)

    # LiveKit Integration
    livekit_url: str = Field(default="")
    livekit_api_key: str = Field(default="")
    livekit_api_secret: str = Field(default="")
    openai_stt_model: str = Field(default="whisper-1")
    openai_tts_model: str = Field(default="gpt-4o-mini-tts")
    openai_tts_voice: str = Field(default="alloy")

    # Paths & Limits
    tutor_upload_dir: str = Field(default=str(BASE_DIR / "data" / "uploads"))
    tutor_max_upload_mb: int = Field(default=15, ge=1, le=50)
    ml_artifacts_dir: str = Field(default=str(BASE_DIR / "ml" / "artifacts"))
    manim_output_dir: str = Field(default=str(BASE_DIR / "data" / "manim"))
    manim_enabled: bool = Field(default=False)

    @field_validator("ai_tutor_internal_secret")
    @classmethod
    def check_secret_in_prod(cls, v: str, info) -> str:
        app_env = info.data.get("app_env", "development")
        if app_env == "production" and (not v or "dev_" in v or "replace_" in v or len(v) < 24):
            raise ValueError("AI_TUTOR_INTERNAL_SECRET must be a strong >=24 char secret in production")
        return v

    @property
    def provider_order_list(self) -> List[str]:
        return [p.strip().lower() for p in self.ai_tutor_provider_order.split(",") if p.strip()]


@lru_cache()
def get_settings() -> Settings:
    settings = Settings()
    Path(settings.tutor_upload_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.ml_artifacts_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.manim_output_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.sqlite_dev_path).parent.mkdir(parents=True, exist_ok=True)
    return settings
