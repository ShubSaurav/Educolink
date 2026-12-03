"""RQ / Async Background Worker for heavy PDF parsing, OCR, and embedding generation."""
from pathlib import Path
from typing import Optional
from ..config import get_settings
from ..db.postgres import get_db
from ..rag.embeddings import get_embedding_service
from ..rag.ingestion import process_document_ingestion

try:
    import redis
    from rq import Queue
except ImportError:  # pragma: no cover
    redis = None
    Queue = None


def ingest_document_job(
    doc_id: str,
    file_path: str,
    mime_type: str,
    subject: str,
    scope: str,
    owner_id: Optional[str],
) -> dict:
    """Executed asynchronously by RQ worker in production, or directly if Redis queue is absent."""
    raw = Path(file_path).read_bytes()
    db = get_db()
    embedder = get_embedding_service()
    return process_document_ingestion(
        doc_id=doc_id,
        content=raw,
        mime_type=mime_type,
        subject=subject,
        scope=scope,  # type: ignore[arg-type]
        owner_id=owner_id,
        db=db,
        embedder=embedder,
    )


def enqueue_ingestion_job(
    doc_id: str,
    file_path: str,
    mime_type: str,
    subject: str,
    scope: str,
    owner_id: Optional[str],
) -> str:
    settings = get_settings()
    if settings.redis_url and redis is not None and Queue is not None:
        try:
            conn = redis.Redis.from_url(settings.redis_url, socket_connect_timeout=2)
            conn.ping()
            q = Queue("ai_tutor_ingestion", connection=conn)
            job = q.enqueue(ingest_document_job, doc_id, file_path, mime_type, subject, scope, owner_id, job_timeout=300)
            return f"queued:{job.id}"
        except Exception:
            pass

    ingest_document_job(doc_id, file_path, mime_type, subject, scope, owner_id)
    return "completed_inline_dev"
