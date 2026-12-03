import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from ..config import Settings, get_settings
from ..db.postgres import DatabaseManager, get_db, utc_now_iso
from .pricing import estimate_cost_usd, estimate_tokens


class QuotaExceededError(Exception):
    def __init__(self, message: str, usage: Dict[str, Any]):
        super().__init__(message)
        self.usage = usage


def _today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def get_daily_usage(student_id: str, db: Optional[DatabaseManager] = None) -> Dict[str, Any]:
    db = db or get_db()
    today = _today_str()
    row = db.fetchone(
        "SELECT * FROM user_ai_usage_daily WHERE student_id = %s AND usage_date = %s",
        (student_id, today),
    )
    if not row:
        return {
            "student_id": student_id,
            "usage_date": today,
            "requests_count": 0,
            "tokens_in": 0,
            "tokens_out": 0,
            "voice_seconds": 0,
            "estimated_cost_usd": 0.0,
        }
    return row


def check_user_quota(student_id: str, settings: Optional[Settings] = None, db: Optional[DatabaseManager] = None) -> Optional[str]:
    """
    Verifies daily request, token, and cost budgets for a student.
    Returns an optional soft-warning string at >=80% utilization, or raises QuotaExceededError at 100%.
    """
    settings = settings or get_settings()
    usage = get_daily_usage(student_id, db=db)

    total_tokens = int(usage["tokens_in"]) + int(usage["tokens_out"])
    reqs = int(usage["requests_count"])
    cost = float(usage["estimated_cost_usd"])

    if reqs >= settings.daily_request_limit_per_user:
        raise QuotaExceededError(
            f"Daily tutor request limit ({settings.daily_request_limit_per_user}) reached. Resets at 00:00 UTC.",
            usage,
        )
    if total_tokens >= settings.daily_token_budget_per_user:
        raise QuotaExceededError(
            f"Daily token budget ({settings.daily_token_budget_per_user} tokens) exhausted. Resets at 00:00 UTC.",
            usage,
        )
    if cost >= settings.daily_cost_usd_limit_per_user:
        raise QuotaExceededError(
            f"Daily AI usage cost cap (${settings.daily_cost_usd_limit_per_user:.2f}) reached. Resets at 00:00 UTC.",
            usage,
        )

    token_ratio = total_tokens / max(1, settings.daily_token_budget_per_user)
    req_ratio = reqs / max(1, settings.daily_request_limit_per_user)
    if token_ratio >= 0.8 or req_ratio >= 0.8:
        pct = int(max(token_ratio, req_ratio) * 100)
        return f"You have used {pct}% of today's AI Tutor quota ({total_tokens}/{settings.daily_token_budget_per_user} tokens)."
    return None


def record_ai_usage(
    student_id: str,
    operation: str,
    provider: str,
    model: str,
    tokens_in: int,
    tokens_out: int,
    latency_ms: int,
    session_id: Optional[str] = None,
    voice_seconds: int = 0,
    status: str = "success",
    db: Optional[DatabaseManager] = None,
) -> float:
    db = db or get_db()
    today = _today_str()
    now = utc_now_iso()
    cost = estimate_cost_usd(model, tokens_in, tokens_out)

    db.execute(
        """
        INSERT INTO ai_usage_ledger (
            id, student_id, session_id, operation, provider, model,
            tokens_in, tokens_out, latency_ms, estimated_cost_usd, status, created_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (str(uuid.uuid4()), student_id, session_id, operation, provider, model, tokens_in, tokens_out, latency_ms, cost, status, now),
    )

    existing = db.fetchone(
        "SELECT student_id FROM user_ai_usage_daily WHERE student_id = %s AND usage_date = %s",
        (student_id, today),
    )
    if existing:
        db.execute(
            """
            UPDATE user_ai_usage_daily
            SET requests_count = requests_count + 1,
                tokens_in = tokens_in + %s,
                tokens_out = tokens_out + %s,
                voice_seconds = voice_seconds + %s,
                estimated_cost_usd = estimated_cost_usd + %s,
                updated_at = %s
            WHERE student_id = %s AND usage_date = %s
            """,
            (tokens_in, tokens_out, voice_seconds, cost, now, student_id, today),
        )
    else:
        db.execute(
            """
            INSERT INTO user_ai_usage_daily (
                student_id, usage_date, requests_count, tokens_in, tokens_out,
                voice_seconds, estimated_cost_usd, updated_at
            ) VALUES (%s, %s, 1, %s, %s, %s, %s, %s)
            """,
            (student_id, today, tokens_in, tokens_out, voice_seconds, cost, now),
        )
    return cost


def trim_to_token_budget(items: List[str], max_tokens: int) -> List[str]:
    kept: List[str] = []
    used = 0
    for item in items:
        t = estimate_tokens(item)
        if used + t > max_tokens:
            if not kept and max_tokens > 40:
                kept.append(item[: max_tokens * 4])
            break
        kept.append(item)
        used += t
    return kept
