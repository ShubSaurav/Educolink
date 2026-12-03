import json
import uuid
from typing import Any, Dict, Optional
from ..db.postgres import DatabaseManager, get_db, utc_now_iso


def record_learning_event(
    student_id: str,
    event_type: str,
    subject: str = "General",
    concept_id: Optional[str] = None,
    session_id: Optional[str] = None,
    turn_id: Optional[str] = None,
    is_correct: Optional[bool] = None,
    hints_used: int = 0,
    time_spent_sec: int = 0,
    payload: Optional[Dict[str, Any]] = None,
    is_synthetic: bool = False,
    db: Optional[DatabaseManager] = None,
) -> str:
    """
    Persists a structured pedagogical event into `learning_events` rather than relying solely
    on raw chat text. Also records validated correctness observations into `student_interactions`.
    """
    db = db or get_db()
    event_id = str(uuid.uuid4())
    now = utc_now_iso()
    payload_str = json.dumps(payload or {})

    correct_val: Any = is_correct
    synth_val: Any = is_synthetic
    if db.backend_type != "postgres_pgvector":
        correct_val = None if is_correct is None else int(bool(is_correct))
        synth_val = int(bool(is_synthetic))

    db.execute(
        """
        INSERT INTO learning_events (
            id, student_id, session_id, turn_id, event_type, subject, concept_id,
            is_correct, hints_used, time_spent_sec, payload, is_synthetic, created_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            event_id,
            student_id,
            session_id,
            turn_id,
            event_type,
            subject,
            concept_id,
            correct_val,
            max(0, int(hints_used)),
            max(0, int(time_spent_sec)),
            payload_str,
            synth_val,
            now,
        ),
    )

    if is_correct is not None and concept_id:
        q_id = str((payload or {}).get("question_id") or turn_id or event_id)
        difficulty = int((payload or {}).get("difficulty") or 2)
        db.execute(
            """
            INSERT INTO student_interactions (
                id, student_id, concept_id, question_id, is_correct,
                time_spent_sec, hints_used, attempt_number, difficulty, is_synthetic, created_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                str(uuid.uuid4()),
                student_id,
                concept_id,
                q_id,
                (bool(is_correct) if db.backend_type == "postgres_pgvector" else int(bool(is_correct))),
                max(0, int(time_spent_sec)),
                max(0, int(hints_used)),
                max(1, int((payload or {}).get("attempt_number") or 1)),
                min(5, max(1, difficulty)),
                synth_val,
                now,
            ),
        )

    return event_id
