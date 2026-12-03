from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from ..db.postgres import DatabaseManager, get_db, utc_now_iso

# Standard BKT defaults (active Day 1 baseline)
DEFAULT_BKT_PARAMS = {
    "p_init": 0.25,
    "p_transit": 0.18,
    "p_slip": 0.10,
    "p_guess": 0.20,
}


def bkt_posterior_update(
    p_known: float,
    is_correct: bool,
    hints_used: int = 0,
    p_transit: float = DEFAULT_BKT_PARAMS["p_transit"],
    p_slip: float = DEFAULT_BKT_PARAMS["p_slip"],
    p_guess: float = DEFAULT_BKT_PARAMS["p_guess"],
) -> Tuple[float, float]:
    """
    Bayesian Knowledge Tracing update returning (updated_mastery, p_next_correct).
    Adjusts evidence weight conservatively when hints were used.
    """
    p_l = min(0.99, max(0.01, float(p_known)))
    effective_correct = is_correct and hints_used == 0

    if effective_correct:
        num = p_l * (1.0 - p_slip)
        den = num + (1.0 - p_l) * p_guess
        p_given_obs = num / max(1e-9, den)
    elif is_correct and hints_used > 0:
        # Correct with hints gives partial evidence
        num = p_l * (1.0 - p_slip)
        den = num + (1.0 - p_l) * min(0.65, p_guess + 0.15 * hints_used)
        p_given_obs = num / max(1e-9, den)
    else:
        num = p_l * p_slip
        den = num + (1.0 - p_l) * (1.0 - p_guess)
        p_given_obs = num / max(1e-9, den)

    p_updated = p_given_obs + (1.0 - p_given_obs) * (p_transit if is_correct else p_transit * 0.35)
    p_updated = round(min(0.99, max(0.02, p_updated)), 4)
    p_next = round(p_updated * (1.0 - p_slip) + (1.0 - p_updated) * p_guess, 4)
    return p_updated, p_next


def compute_next_review_iso(mastery: float, streak: int) -> str:
    """SM-2 inspired spaced repetition interval scaled by concept mastery and streak."""
    if mastery < 0.45:
        hours = 12
    elif mastery < 0.70:
        hours = 24 * max(1, streak)
    else:
        hours = 24 * min(14, max(3, streak * 2))
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def update_concept_mastery(
    student_id: str,
    concept_id: str,
    is_correct: Optional[bool],
    hints_used: int = 0,
    db: Optional[DatabaseManager] = None,
) -> Dict[str, Any]:
    db = db or get_db()
    now = utc_now_iso()
    row = db.fetchone(
        "SELECT * FROM student_concept_mastery WHERE student_id = %s AND concept_id = %s",
        (student_id, concept_id),
    )

    prev_p = float(row["bkt_mastery"]) if row else DEFAULT_BKT_PARAMS["p_init"]
    attempts = int(row["attempts"]) if row else 0
    correct_attempts = int(row["correct_attempts"]) if row else 0
    total_hints = int(row["hints_used"]) if row else 0
    streak = int(row["streak"]) if row else 0

    if is_correct is not None:
        new_p, p_next = bkt_posterior_update(prev_p, bool(is_correct), hints_used=hints_used)
        attempts += 1
        if is_correct:
            correct_attempts += 1
            streak += 1
        else:
            streak = 0
        total_hints += max(0, hints_used)
    else:
        # Viewing explanation gives gentle exploration bump without pretending mastery
        new_p = round(min(0.95, prev_p + 0.02), 4)
        p_next = round(new_p * 0.9 + (1.0 - new_p) * 0.2, 4)

    next_review = compute_next_review_iso(new_p, streak)

    if row:
        db.execute(
            """
            UPDATE student_concept_mastery
            SET bkt_mastery = %s, active_model = 'bkt_baseline', attempts = %s,
                correct_attempts = %s, hints_used = %s, streak = %s,
                next_review_at = %s, last_practiced_at = %s
            WHERE student_id = %s AND concept_id = %s
            """,
            (new_p, attempts, correct_attempts, total_hints, streak, next_review, now, student_id, concept_id),
        )
    else:
        db.execute(
            """
            INSERT INTO student_concept_mastery (
                student_id, concept_id, bkt_mastery, active_model, attempts,
                correct_attempts, hints_used, streak, next_review_at, last_practiced_at
            ) VALUES (%s, %s, %s, 'bkt_baseline', %s, %s, %s, %s, %s, %s)
            """,
            (student_id, concept_id, new_p, attempts, correct_attempts, total_hints, streak, next_review, now),
        )

    return {
        "concept_id": concept_id,
        "bkt_mastery": new_p,
        "p_next_correct": p_next,
        "active_model": "bkt_baseline",
        "attempts": attempts,
        "correct_attempts": correct_attempts,
        "streak": streak,
        "next_review_at": next_review,
    }


def get_student_learning_profile(student_id: str, db: Optional[DatabaseManager] = None) -> Dict[str, Any]:
    db = db or get_db()
    rows = db.fetchall(
        """
        SELECT m.*, n.slug, n.name, n.subject, n.difficulty_level
        FROM student_concept_mastery m
        JOIN concept_nodes n ON n.id = m.concept_id
        WHERE m.student_id = %s
        ORDER BY m.bkt_mastery ASC, m.last_practiced_at DESC
        """,
        (student_id,),
    )

    concept_mastery = []
    weak_areas = []
    for r in rows:
        p = float(r["bkt_mastery"])
        status = "mastered" if p >= 0.78 else ("weak" if p < 0.48 and int(r["attempts"]) >= 1 else "learning")
        item = {
            "concept_id": r["concept_id"],
            "slug": r["slug"],
            "name": r["name"],
            "subject": r["subject"],
            "bkt_mastery": round(p, 4),
            "mastery_pct": round(p * 100),
            "xgb_mastery": r.get("xgb_mastery"),
            "active_model": r.get("active_model", "bkt_baseline"),
            "attempts": int(r["attempts"]),
            "correct_attempts": int(r["correct_attempts"]),
            "hints_used": int(r["hints_used"]),
            "streak": int(r["streak"]),
            "next_review_at": r.get("next_review_at"),
            "status": status,
        }
        concept_mastery.append(item)
        if status == "weak":
            weak_areas.append(item)

    recent_events = db.fetchall(
        "SELECT event_type, subject, is_correct, created_at FROM learning_events WHERE student_id = %s ORDER BY created_at DESC LIMIT 20",
        (student_id,),
    )

    return {
        "student_id": student_id,
        "active_knowledge_model": "bkt_baseline",
        "concept_mastery": concept_mastery,
        "weak_areas": weak_areas,
        "recent_events": recent_events,
    }
