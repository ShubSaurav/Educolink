import json
import uuid
from typing import Any, Dict, List, Optional
import numpy as np
from ..db.postgres import DatabaseManager, get_db, utc_now_iso
from ..rag.embeddings import EmbeddingService, get_embedding_service
from ..rag.knowledge_graph import get_concept_neighborhood, match_concept_from_text


def is_memory_enabled(student_id: str, db: Optional[DatabaseManager] = None) -> bool:
    db = db or get_db()
    row = db.fetchone("SELECT memory_enabled FROM student_memory_settings WHERE student_id = %s", (student_id,))
    if not row:
        return True
    return bool(row["memory_enabled"])


def set_memory_enabled(student_id: str, enabled: bool, db: Optional[DatabaseManager] = None) -> Dict[str, Any]:
    db = db or get_db()
    now = utc_now_iso()
    val = bool(enabled) if db.backend_type == "postgres_pgvector" else int(bool(enabled))
    existing = db.fetchone("SELECT student_id FROM student_memory_settings WHERE student_id = %s", (student_id,))
    if existing:
        db.execute(
            "UPDATE student_memory_settings SET memory_enabled = %s, updated_at = %s WHERE student_id = %s",
            (val, now, student_id),
        )
    else:
        db.execute(
            "INSERT INTO student_memory_settings (student_id, memory_enabled, updated_at) VALUES (%s, %s, %s)",
            (student_id, val, now),
        )
    return {"student_id": student_id, "memory_enabled": bool(enabled), "updated_at": now}


def create_memory_item(
    student_id: str,
    memory_type: str,
    subject: str,
    summary: str,
    details: str = "",
    concept_id: Optional[str] = None,
    source_turn_id: Optional[str] = None,
    db: Optional[DatabaseManager] = None,
    embedder: Optional[EmbeddingService] = None,
    respect_opt_out: bool = True,
) -> Optional[Dict[str, Any]]:
    db = db or get_db()
    if respect_opt_out and not is_memory_enabled(student_id, db=db):
        return None

    embedder = embedder or get_embedding_service()
    if not concept_id:
        matched = match_concept_from_text(f"{summary} {details}", subject=subject, db=db)
        concept_id = matched["id"] if matched else None

    mem_id = str(uuid.uuid4())
    now = utc_now_iso()
    emb = embedder.embed_query(f"{subject}: {summary}. {details}".strip())

    if db.backend_type == "postgres_pgvector":
        vec_lit = "[" + ",".join(f"{x:.6f}" for x in emb) + "]"
        db.execute(
            """
            INSERT INTO student_memory_items (
                id, student_id, memory_type, status, subject, concept_id,
                summary, details, embedding, source_turn_id, created_at, updated_at
            ) VALUES (%s, %s, %s, 'active', %s, %s, %s, %s, %s::vector, %s, %s, %s)
            """,
            (mem_id, student_id, memory_type, subject, concept_id, summary, details, vec_lit, source_turn_id, now, now),
        )
    else:
        db.execute(
            """
            INSERT INTO student_memory_items (
                id, student_id, memory_type, status, subject, concept_id,
                summary, details, embedding_json, embedding_dim, source_turn_id, created_at, updated_at
            ) VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (mem_id, student_id, memory_type, subject, concept_id, summary, details, json.dumps(emb), len(emb), source_turn_id, now, now),
        )

    return {
        "id": mem_id,
        "memory_type": memory_type,
        "status": "active",
        "subject": subject,
        "concept_id": concept_id,
        "summary": summary,
        "details": details,
        "created_at": now,
        "updated_at": now,
    }


def list_memory_items(
    student_id: str,
    memory_type: Optional[str] = None,
    subject: Optional[str] = None,
    limit: int = 50,
    db: Optional[DatabaseManager] = None,
) -> List[Dict[str, Any]]:
    db = db or get_db()
    clauses = ["student_id = %s"]
    params: list[Any] = [student_id]
    if memory_type:
        clauses.append("memory_type = %s")
        params.append(memory_type)
    if subject:
        clauses.append("subject = %s")
        params.append(subject)
    params.append(min(100, max(1, limit)))

    rows = db.fetchall(
        f"""
        SELECT id, memory_type, status, subject, concept_id, summary, details, created_at, updated_at
        FROM student_memory_items
        WHERE {' AND '.join(clauses)}
        ORDER BY updated_at DESC
        LIMIT %s
        """,
        tuple(params),
    )
    return rows


def update_memory_item(
    student_id: str,
    memory_id: str,
    summary: Optional[str] = None,
    details: Optional[str] = None,
    status: Optional[str] = None,
    subject: Optional[str] = None,
    db: Optional[DatabaseManager] = None,
    embedder: Optional[EmbeddingService] = None,
) -> Optional[Dict[str, Any]]:
    db = db or get_db()
    existing = db.fetchone(
        "SELECT * FROM student_memory_items WHERE id = %s AND student_id = %s",
        (memory_id, student_id),
    )
    if not existing:
        return None

    new_summary = summary if summary is not None else existing["summary"]
    new_details = details if details is not None else existing["details"]
    new_status = status if status is not None else existing["status"]
    new_subject = subject if subject is not None else existing["subject"]
    now = utc_now_iso()

    embedder = embedder or get_embedding_service()
    emb = embedder.embed_query(f"{new_subject}: {new_summary}. {new_details}".strip())

    if db.backend_type == "postgres_pgvector":
        vec_lit = "[" + ",".join(f"{x:.6f}" for x in emb) + "]"
        db.execute(
            """
            UPDATE student_memory_items
            SET summary = %s, details = %s, status = %s, subject = %s, embedding = %s::vector, updated_at = %s
            WHERE id = %s AND student_id = %s
            """,
            (new_summary, new_details, new_status, new_subject, vec_lit, now, memory_id, student_id),
        )
    else:
        db.execute(
            """
            UPDATE student_memory_items
            SET summary = ?, details = ?, status = ?, subject = ?, embedding_json = ?, embedding_dim = ?, updated_at = ?
            WHERE id = ? AND student_id = ?
            """,
            (new_summary, new_details, new_status, new_subject, json.dumps(emb), len(emb), now, memory_id, student_id),
        )

    return {
        "id": memory_id,
        "memory_type": existing["memory_type"],
        "status": new_status,
        "subject": new_subject,
        "concept_id": existing["concept_id"],
        "summary": new_summary,
        "details": new_details,
        "created_at": existing["created_at"],
        "updated_at": now,
    }


def delete_memory_item(student_id: str, memory_id: str, db: Optional[DatabaseManager] = None) -> bool:
    db = db or get_db()
    existing = db.fetchone("SELECT id FROM student_memory_items WHERE id = %s AND student_id = %s", (memory_id, student_id))
    if not existing:
        return False
    db.execute("DELETE FROM student_memory_items WHERE id = %s AND student_id = %s", (memory_id, student_id))
    return True


def clear_all_memory(student_id: str, db: Optional[DatabaseManager] = None) -> int:
    db = db or get_db()
    count_row = db.fetchone("SELECT COUNT(*) AS cnt FROM student_memory_items WHERE student_id = %s", (student_id,))
    cnt = int(count_row["cnt"]) if count_row else 0
    db.execute("DELETE FROM student_memory_items WHERE student_id = %s", (student_id,))
    return cnt


def retrieve_related_memories(
    student_id: str,
    query: str,
    concept_id: Optional[str] = None,
    top_k: int = 4,
    db: Optional[DatabaseManager] = None,
    embedder: Optional[EmbeddingService] = None,
) -> List[Dict[str, Any]]:
    """
    Retrieves semantically and conceptually linked private student memories (doubts, mistakes, solved problems).
    Returns [] immediately if the student disabled personal memory.
    """
    db = db or get_db()
    if not is_memory_enabled(student_id, db=db):
        return []

    embedder = embedder or get_embedding_service()
    q_emb = embedder.embed_query(query)

    related_concept_ids = set()
    if concept_id:
        related_concept_ids.add(concept_id)
        neighborhood = get_concept_neighborhood(concept_id, db=db)
        for p in neighborhood.get("prerequisites", []):
            related_concept_ids.add(p["id"])
        for r in neighborhood.get("related", []):
            related_concept_ids.add(r["id"])

    if db.backend_type == "postgres_pgvector":
        vec_lit = "[" + ",".join(f"{x:.6f}" for x in q_emb) + "]"
        rows = db.fetchall(
            f"""
            SELECT id, memory_type, status, subject, concept_id, summary, details,
                   1.0 - (embedding <=> %s::vector) AS similarity
            FROM student_memory_items
            WHERE student_id = %s AND status != 'archived'
            ORDER BY embedding <=> '{vec_lit}'::vector ASC
            LIMIT 25
            """,
            (vec_lit, student_id),
        )
    else:
        raw_rows = db.fetchall(
            """
            SELECT id, memory_type, status, subject, concept_id, summary, details, embedding_json
            FROM student_memory_items
            WHERE student_id = ? AND status != 'archived'
            """,
            (student_id,),
        )
        q_vec = np.array(q_emb, dtype=np.float32)
        rows = []
        for r in raw_rows:
            emb = np.array(json.loads(r["embedding_json"]), dtype=np.float32)
            sim = float(np.dot(q_vec, emb)) if len(emb) == len(q_vec) else 0.0
            rows.append({**{k: v for k, v in r.items() if k != "embedding_json"}, "similarity": sim})

    scored: List[Dict[str, Any]] = []
    for r in rows:
        sim = float(r.get("similarity", 0.0))
        concept_boost = 0.25 if r.get("concept_id") and r["concept_id"] in related_concept_ids else 0.0
        total = sim + concept_boost
        if total >= 0.20 or concept_boost > 0:
            reason = "Shared prerequisite / related concept" if concept_boost > 0 else "Semantic question similarity"
            scored.append({
                "memory_id": r["id"],
                "memory_type": r["memory_type"],
                "summary": r["summary"],
                "similarity": round(min(1.0, total), 4),
                "relationship_reason": reason,
            })

    scored.sort(key=lambda x: x["similarity"], reverse=True)
    return scored[:top_k]
