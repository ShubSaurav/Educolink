import hashlib
import io
import json
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Tuple
from ..config import Settings, get_settings
from ..db.postgres import DatabaseManager, get_db, utc_now_iso
from ..logging_metrics import get_logger
from .chunking import chunk_pages
from .embeddings import EmbeddingService, get_embedding_service

logger = get_logger("rag_ingestion")

try:
    from pypdf import PdfReader
except ImportError:  # pragma: no cover
    PdfReader = None

try:
    import fitz  # PyMuPDF
except ImportError:  # pragma: no cover
    fitz = None

try:
    import pytesseract
    from pdf2image import convert_from_bytes
except ImportError:  # pragma: no cover
    pytesseract = None
    convert_from_bytes = None


SAFE_NAME_RE = re.compile(r"[^a-zA-Z0-9_.-]+")


def sanitize_filename(name: str) -> str:
    base = Path(str(name or "document")).name
    cleaned = SAFE_NAME_RE.sub("_", base).strip("._")
    return cleaned[:100] or "document.pdf"


def validate_uploaded_file(content: bytes, filename: str, max_mb: int = 15) -> str:
    """Validates file size and magic bytes/UTF-8 encoding. Returns detected mime_type."""
    if not content:
        raise ValueError("Uploaded file is empty.")
    if len(content) > max_mb * 1024 * 1024:
        raise ValueError(f"File exceeds maximum allowed size of {max_mb} MB.")

    ext = Path(filename).suffix.lower()
    if ext == ".pdf" or content[:5] == b"%PDF-":
        if content[:5] != b"%PDF-":
            raise ValueError("Invalid PDF file signature (%PDF- header missing).")
        return "application/pdf"

    if ext in {".txt", ".md", ".csv", ".py", ".java", ".cpp", ".js"}:
        try:
            content.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise ValueError("Text document must be valid UTF-8.") from exc
        return "text/plain"

    raise ValueError("Unsupported document type. Upload a PDF, Markdown (.md), or plain text (.txt) file.")


def extract_pages_from_bytes(content: bytes, mime_type: str) -> Tuple[List[Tuple[int, str]], bool]:
    """Extracts per-page text from PDF or text files, triggering OCR on scanned pages if available."""
    if mime_type != "application/pdf":
        text = content.decode("utf-8", errors="replace").strip()
        return ([(1, text)] if text else []), False

    pages: List[Tuple[int, str]] = []
    ocr_used = False

    if fitz is not None:
        doc = fitz.open(stream=content, filetype="pdf")
        for idx, page in enumerate(doc, start=1):
            pages.append((idx, (page.get_text("text") or "").strip()))
    elif PdfReader is not None:
        reader = PdfReader(io.BytesIO(content))
        for idx, page in enumerate(reader.pages, start=1):
            pages.append((idx, (page.extract_text() or "").strip()))
    else:
        raise RuntimeError("No PDF parser available (install pypdf or pymupdf).")

    # Trigger OCR if extracted text density is low (likely scanned PDF)
    total_chars = sum(len(p[1]) for p in pages)
    if pages and total_chars < len(pages) * 40 and pytesseract is not None and convert_from_bytes is not None:
        try:
            images = convert_from_bytes(content)
            ocr_pages: List[Tuple[int, str]] = []
            for idx, img in enumerate(images, start=1):
                ocr_txt = pytesseract.image_to_string(img) or ""
                ocr_pages.append((idx, ocr_txt.strip()))
            if sum(len(p[1]) for p in ocr_pages) > total_chars:
                pages = ocr_pages
                ocr_used = True
        except Exception as exc:
            logger.warning("OCR fallback failed", extra={"extra_fields": {"error": str(exc)}})

    return pages, ocr_used


def create_document_record(
    scope: Literal["shared", "private"],
    owner_id: Optional[str],
    title: str,
    subject: str,
    filename: str,
    content: bytes,
    mime_type: str,
    source_url: Optional[str] = None,
    db: Optional[DatabaseManager] = None,
) -> Dict[str, Any]:
    if scope == "private" and not owner_id:
        raise ValueError("owner_id is mandatory for private documents")
    if scope == "shared":
        owner_id = None

    db = db or get_db()
    doc_id = str(uuid.uuid4())
    file_hash = hashlib.sha256(content).hexdigest()
    now = utc_now_iso()
    safe_name = sanitize_filename(filename)

    db.execute(
        """
        INSERT INTO documents (
            id, scope, owner_id, title, subject, source_url, filename,
            file_hash, mime_type, file_size_bytes, page_count, ingestion_status, ocr_used, created_at, updated_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 0, 'queued', %s, %s, %s)
        """,
        (
            doc_id,
            scope,
            owner_id,
            title.strip() or safe_name,
            subject.strip() or "General",
            source_url,
            safe_name,
            file_hash,
            mime_type,
            len(content),
            False if db.backend_type == "postgres_pgvector" else 0,
            now,
            now,
        ),
    )
    return {"id": doc_id, "scope": scope, "owner_id": owner_id, "title": title.strip() or safe_name, "subject": subject, "ingestion_status": "queued"}


def process_document_ingestion(
    doc_id: str,
    content: bytes,
    mime_type: str,
    subject: str,
    scope: Literal["shared", "private"],
    owner_id: Optional[str],
    db: Optional[DatabaseManager] = None,
    embedder: Optional[EmbeddingService] = None,
) -> Dict[str, Any]:
    db = db or get_db()
    embedder = embedder or get_embedding_service()
    now = utc_now_iso()

    db.execute("UPDATE documents SET ingestion_status = 'processing', updated_at = %s WHERE id = %s", (now, doc_id))

    try:
        pages, ocr_used = extract_pages_from_bytes(content, mime_type)
        chunks = chunk_pages(pages)
        if not chunks:
            raise ValueError("No readable text extracted from document.")

        embeddings = embedder.embed_texts([c.content for c in chunks])
        for chunk, emb in zip(chunks, embeddings):
            chunk_id = str(uuid.uuid4())
            if db.backend_type == "postgres_pgvector":
                vec_literal = "[" + ",".join(f"{x:.6f}" for x in emb) + "]"
                db.execute(
                    """
                    INSERT INTO document_chunks (
                        id, document_id, scope, owner_id, subject,
                        chunk_index, page_number, section_heading, content, embedding, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::vector, %s)
                    """,
                    (
                        chunk_id,
                        doc_id,
                        scope,
                        owner_id,
                        subject,
                        chunk.chunk_index,
                        chunk.page_number,
                        chunk.section_heading,
                        chunk.content,
                        vec_literal,
                        utc_now_iso(),
                    ),
                )
            else:
                db.execute(
                    """
                    INSERT INTO document_chunks (
                        id, document_id, scope, owner_id, subject,
                        chunk_index, page_number, section_heading, content, embedding_json, embedding_dim, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        chunk_id,
                        doc_id,
                        scope,
                        owner_id,
                        subject,
                        chunk.chunk_index,
                        chunk.page_number,
                        chunk.section_heading,
                        chunk.content,
                        json.dumps(emb),
                        len(emb),
                        utc_now_iso(),
                    ),
                )

        db.execute(
            """
            UPDATE documents
            SET ingestion_status = 'ready', page_count = %s, ocr_used = %s, updated_at = %s
            WHERE id = %s
            """,
            (len(pages), (ocr_used if db.backend_type == "postgres_pgvector" else int(ocr_used)), utc_now_iso(), doc_id),
        )
        return {"doc_id": doc_id, "status": "ready", "pages": len(pages), "chunks": len(chunks), "ocr_used": ocr_used}
    except Exception as exc:
        db.execute(
            "UPDATE documents SET ingestion_status = 'failed', ingestion_error = %s, updated_at = %s WHERE id = %s",
            (str(exc)[:500], utc_now_iso(), doc_id),
        )
        raise
