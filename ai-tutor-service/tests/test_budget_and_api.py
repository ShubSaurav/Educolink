from fastapi.testclient import TestClient
import pytest
from app.config import Settings, get_settings
from app.db.redis_client import StateStore
from app.llm.adapter import CircuitBreaker
from app.llm.budget import QuotaExceededError, check_user_quota, record_ai_usage
from app.main import app


def test_quota_tracking_and_circuit_breaker(isolated_db):
    cfg = Settings(app_env="test", daily_request_limit_per_user=2, daily_token_budget_per_user=1000)
    assert check_user_quota("stu_q", settings=cfg, db=isolated_db) is None

    record_ai_usage("stu_q", "tutor_turn", "offline_fallback", "offline-socratic-v1", 200, 100, 10, db=isolated_db)
    record_ai_usage("stu_q", "tutor_turn", "offline_fallback", "offline-socratic-v1", 200, 100, 10, db=isolated_db)

    with pytest.raises(QuotaExceededError):
        check_user_quota("stu_q", settings=cfg, db=isolated_db)

    cb = CircuitBreaker(StateStore(""))
    assert cb.is_open("gemini") is False
    cb.record_failure("gemini")
    cb.record_failure("gemini")
    cb.record_failure("gemini")
    assert cb.is_open("gemini") is True
    cb.record_success("gemini")
    assert cb.is_open("gemini") is False


def test_fastapi_gateway_auth_and_endpoints(isolated_db):
    settings = get_settings()
    client = TestClient(app)

    # Unauthorized missing internal secret
    assert client.get("/tutor/sessions").status_code == 401

    headers = {"X-Internal-Secret": settings.ai_tutor_internal_secret, "X-Student-Id": "stu_api_1"}
    assert client.get("/health/live").json()["ok"] is True
    assert client.get("/health/ready").json()["ok"] is True

    # ML classification & BKT prediction endpoints
    clf_res = client.post("/tutor/ml/classify", json={"text": "Explain binary search in Hinglish"}, headers=headers)
    assert clf_res.status_code == 200
    assert clf_res.json()["subject"] == "DSA"

    kt_res = client.post("/tutor/ml/knowledge-predict", json={"concept_slug": "binary-search", "attempts": 3, "correct_attempts": 2}, headers=headers)
    assert kt_res.status_code == 200
    assert kt_res.json()["active_model"] == "bkt_baseline"

    # Chat turn + learning event + profile + voice interrupt
    chat_res = client.post("/tutor/chat", json={"message": "Explain TCP 3-way handshake", "subject": "Computer Networks"}, headers=headers)
    assert chat_res.status_code == 200
    data = chat_res.json()
    sid = data["session_id"]
    assert data["plan"]["visualization_spec"]["viz_type"] == "network_diagram"

    ev_res = client.post("/tutor/events", json={"session_id": sid, "event_type": "check_answered", "subject": "Computer Networks", "concept_slug": "tcp-handshake", "is_correct": False}, headers=headers)
    assert ev_res.status_code == 200

    prof_res = client.get("/tutor/profile", headers=headers)
    assert prof_res.status_code == 200
    assert len(prof_res.json()["concept_mastery"]) >= 1
    assert len(prof_res.json()["recommendations"]) >= 1

    int_res = client.post("/tutor/voice/interrupt", json={"session_id": sid}, headers=headers)
    assert int_res.status_code == 200
    assert int_res.json()["interrupted"] is True
