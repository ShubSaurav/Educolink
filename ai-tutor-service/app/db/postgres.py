import json
import re
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Generator, List, Optional, Tuple
from ..config import BASE_DIR, Settings, get_settings
from ..logging_metrics import get_logger

logger = get_logger("database")

try:
    import psycopg
    from psycopg.rows import dict_row
    from psycopg_pool import ConnectionPool
except ImportError:  # pragma: no cover
    psycopg = None
    dict_row = None
    ConnectionPool = None


SQLITE_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS rag_system_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    embedding_model_name TEXT NOT NULL,
    embedding_dimension INTEGER NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    scope TEXT NOT NULL CHECK (scope IN ('shared', 'private')),
    owner_id TEXT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT 'General',
    source_url TEXT,
    filename TEXT NOT NULL,
    file_hash TEXT NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/pdf',
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    page_count INTEGER NOT NULL DEFAULT 0,
    ingestion_status TEXT NOT NULL DEFAULT 'queued',
    ingestion_error TEXT,
    ocr_used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK ((scope = 'shared' AND owner_id IS NULL) OR (scope = 'private' AND owner_id IS NOT NULL AND length(trim(owner_id)) > 0))
);

CREATE TABLE IF NOT EXISTS document_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    scope TEXT NOT NULL CHECK (scope IN ('shared', 'private')),
    owner_id TEXT,
    subject TEXT NOT NULL DEFAULT 'General',
    chunk_index INTEGER NOT NULL,
    page_number INTEGER NOT NULL DEFAULT 1,
    section_heading TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    embedding_json TEXT NOT NULL,
    embedding_dim INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    CHECK ((scope = 'shared' AND owner_id IS NULL) OR (scope = 'private' AND owner_id IS NOT NULL AND length(trim(owner_id)) > 0))
);

CREATE TABLE IF NOT EXISTS tutor_sessions (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'New AI Tutor Session',
    subject TEXT NOT NULL DEFAULT 'General',
    language TEXT NOT NULL DEFAULT 'auto',
    difficulty TEXT NOT NULL DEFAULT 'adaptive',
    summary TEXT NOT NULL DEFAULT '',
    is_archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tutor_turns (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES tutor_sessions(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'tutor')),
    content TEXT NOT NULL,
    classified_intent TEXT,
    classified_subject TEXT,
    pedagogical_stage TEXT,
    teaching_steps TEXT NOT NULL DEFAULT '[]',
    socratic_question TEXT,
    progressive_hints TEXT NOT NULL DEFAULT '[]',
    visualization_spec TEXT,
    citations TEXT NOT NULL DEFAULT '[]',
    memory_links TEXT NOT NULL DEFAULT '[]',
    provider_used TEXT,
    model_used TEXT,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS concept_nodes (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    difficulty_level INTEGER NOT NULL DEFAULT 2,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS concept_edges (
    id TEXT PRIMARY KEY,
    source_concept_id TEXT NOT NULL REFERENCES concept_nodes(id) ON DELETE CASCADE,
    target_concept_id TEXT NOT NULL REFERENCES concept_nodes(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL CHECK (relationship_type IN ('PREREQUISITE_OF', 'RELATED_TO', 'PART_OF', 'APPLIED_IN')),
    weight REAL NOT NULL DEFAULT 1.0,
    UNIQUE (source_concept_id, target_concept_id, relationship_type)
);

CREATE TABLE IF NOT EXISTS learning_events (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    session_id TEXT,
    turn_id TEXT,
    event_type TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT 'General',
    concept_id TEXT,
    is_correct INTEGER,
    hints_used INTEGER NOT NULL DEFAULT 0,
    time_spent_sec INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL DEFAULT '{}',
    is_synthetic INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_memory_settings (
    student_id TEXT PRIMARY KEY,
    memory_enabled INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_memory_items (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    memory_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    subject TEXT NOT NULL DEFAULT 'General',
    concept_id TEXT,
    summary TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    embedding_json TEXT NOT NULL,
    embedding_dim INTEGER NOT NULL,
    source_turn_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_concept_mastery (
    student_id TEXT NOT NULL,
    concept_id TEXT NOT NULL REFERENCES concept_nodes(id) ON DELETE CASCADE,
    bkt_mastery REAL NOT NULL DEFAULT 0.25,
    xgb_mastery REAL,
    dkt_mastery REAL,
    active_model TEXT NOT NULL DEFAULT 'bkt_baseline',
    attempts INTEGER NOT NULL DEFAULT 0,
    correct_attempts INTEGER NOT NULL DEFAULT 0,
    hints_used INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    next_review_at TEXT,
    last_practiced_at TEXT NOT NULL,
    PRIMARY KEY (student_id, concept_id)
);

CREATE TABLE IF NOT EXISTS student_interactions (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    concept_id TEXT,
    question_id TEXT NOT NULL,
    is_correct INTEGER NOT NULL,
    time_spent_sec INTEGER NOT NULL DEFAULT 0,
    hints_used INTEGER NOT NULL DEFAULT 0,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    difficulty INTEGER NOT NULL DEFAULT 2,
    is_synthetic INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS model_versions (
    id TEXT PRIMARY KEY,
    model_name TEXT NOT NULL,
    version_tag TEXT NOT NULL,
    algorithm TEXT NOT NULL,
    dataset_source TEXT NOT NULL,
    dataset_hash TEXT NOT NULL,
    sample_count INTEGER NOT NULL DEFAULT 0,
    metrics_json TEXT NOT NULL DEFAULT '{}',
    artifact_path TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    trained_at TEXT NOT NULL,
    UNIQUE (model_name, version_tag)
);

CREATE TABLE IF NOT EXISTS evaluation_runs (
    id TEXT PRIMARY KEY,
    eval_type TEXT NOT NULL,
    model_version_id TEXT,
    metrics_json TEXT NOT NULL DEFAULT '{}',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_ai_usage_daily (
    student_id TEXT NOT NULL,
    usage_date TEXT NOT NULL,
    requests_count INTEGER NOT NULL DEFAULT 0,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    voice_seconds INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd REAL NOT NULL DEFAULT 0.0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (student_id, usage_date)
);

CREATE TABLE IF NOT EXISTS ai_usage_ledger (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    session_id TEXT,
    operation TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd REAL NOT NULL DEFAULT 0.0,
    status TEXT NOT NULL DEFAULT 'success',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback_records (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    turn_id TEXT,
    rating INTEGER NOT NULL,
    helpful_viz INTEGER,
    understood_concept INTEGER,
    comment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def parse_pgvector_dimension(type_str: str) -> Optional[int]:
    match = re.search(r"vector\((\d+)\)", str(type_str or "").lower())
    return int(match.group(1)) if match else None


class DatabaseManager:
    """
    Unified persistence manager supporting PostgreSQL + pgvector in Docker/production
    and local SQLite dev fallback when DATABASE_URL is absent in non-production environments.
    """

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self.backend_type: str = "sqlite_local_dev"
        self._pg_pool = None
        self._sqlite_lock = threading.Lock()
        self._sqlite_conn: Optional[sqlite3.Connection] = None

        use_postgres = False
        if self.settings.ai_tutor_storage_mode == "postgres":
            use_postgres = True
        elif self.settings.ai_tutor_storage_mode == "auto" and self.settings.database_url.strip():
            # Only attempt PostgreSQL if configured; in non-prod dev allow fallback if unreachable
            use_postgres = True

        if use_postgres and self.settings.database_url.strip():
            try:
                if psycopg is None or ConnectionPool is None:
                    raise RuntimeError("psycopg / psycopg_pool packages are not installed")
                self._pg_pool = ConnectionPool(
                    conninfo=self.settings.database_url,
                    min_size=1,
                    max_size=10,
                    open=True,
                    kwargs={"row_factory": dict_row},
                )
                with self._pg_pool.connection() as conn:
                    conn.execute("SELECT 1")
                self.backend_type = "postgres_pgvector"
                self._run_postgres_migrations_and_validate()
                logger.info("Connected to PostgreSQL + pgvector", extra={"extra_fields": {"dim": self.settings.embedding_dimension}})
                return
            except Exception as exc:
                if self.settings.app_env == "production" or self.settings.ai_tutor_storage_mode == "postgres":
                    raise RuntimeError(f"PostgreSQL + pgvector initialization failed: {exc}") from exc
                logger.warning(
                    "PostgreSQL unreachable in development; using local SQLite dev storage fallback",
                    extra={"extra_fields": {"error": str(exc)}},
                )
                self._pg_pool = None

        if self.settings.app_env == "production":
            raise RuntimeError("PostgreSQL DATABASE_URL is required in production")

        self._init_sqlite()

    def _init_sqlite(self) -> None:
        Path(self.settings.sqlite_dev_path).parent.mkdir(parents=True, exist_ok=True)
        self._sqlite_conn = sqlite3.connect(self.settings.sqlite_dev_path, check_same_thread=False)
        self._sqlite_conn.row_factory = sqlite3.Row
        with self._sqlite_lock:
            self._sqlite_conn.execute("PRAGMA foreign_keys = ON;")
            self._sqlite_conn.executescript(SQLITE_SCHEMA_SQL)
            existing = self._sqlite_conn.execute("SELECT * FROM rag_system_config WHERE id = 1").fetchone()
            if existing:
                if int(existing["embedding_dimension"]) != self.settings.embedding_dimension:
                    raise RuntimeError(
                        f"Embedding dimension mismatch in local DB: DB has {existing['embedding_dimension']} "
                        f"for model '{existing['embedding_model_name']}', but configured EMBEDDING_DIMENSION="
                        f"{self.settings.embedding_dimension}. Run reindex before changing dimensions."
                    )
            else:
                self._sqlite_conn.execute(
                    "INSERT INTO rag_system_config (id, embedding_model_name, embedding_dimension, updated_at) VALUES (1, ?, ?, ?)",
                    (self.settings.embedding_model_name, self.settings.embedding_dimension, utc_now_iso()),
                )
            self._sqlite_conn.commit()

    def _run_postgres_migrations_and_validate(self) -> None:
        migration_path = BASE_DIR / "migrations" / "001_init_ai_tutor.sql"
        sql_raw = migration_path.read_text(encoding="utf-8")
        sql_rendered = sql_raw.replace("__EMBEDDING_DIM__", str(int(self.settings.embedding_dimension)))

        with self._pg_pool.connection() as conn:
            conn.execute(sql_rendered)
            self.validate_pgvector_compatibility(conn)

    def validate_pgvector_compatibility(self, conn: Any = None) -> Dict[str, Any]:
        """
        Validates that PostgreSQL pgvector column dimensions and rag_system_config
        match settings.embedding_dimension and settings.embedding_model_name.
        Raises RuntimeError loudly on mismatch.
        """
        expected_dim = int(self.settings.embedding_dimension)
        expected_model = self.settings.embedding_model_name

        if self.backend_type != "postgres_pgvector":
            with self._sqlite_lock:
                row = self._sqlite_conn.execute("SELECT * FROM rag_system_config WHERE id = 1").fetchone()
                if row and int(row["embedding_dimension"]) != expected_dim:
                    raise RuntimeError(
                        f"Embedding dimension mismatch: expected {expected_dim}, found {row['embedding_dimension']}"
                    )
            return {"backend": self.backend_type, "dimension": expected_dim, "compatible": True}

        def _check(c: Any) -> Dict[str, Any]:
            cols = c.execute(
                """
                SELECT a.attname AS col_name, t.relname AS table_name,
                       format_type(a.atttypid, a.atttypmod) AS formatted_type
                FROM pg_attribute a
                JOIN pg_class t ON a.attrelid = t.oid
                WHERE t.relname IN ('document_chunks', 'student_memory_items')
                  AND a.attname = 'embedding'
                  AND NOT a.attisdropped;
                """
            ).fetchall()

            for col in cols:
                col_dim = parse_pgvector_dimension(col["formatted_type"])
                if col_dim != expected_dim:
                    raise RuntimeError(
                        f"pgvector schema mismatch on {col['table_name']}.{col['col_name']}: "
                        f"database has {col['formatted_type']} but EMBEDDING_DIMENSION={expected_dim}. "
                        f"Run reindex migration before changing embedding dimension."
                    )

            cfg = c.execute("SELECT embedding_model_name, embedding_dimension FROM rag_system_config WHERE id = 1").fetchone()
            if cfg:
                if int(cfg["embedding_dimension"]) != expected_dim:
                    raise RuntimeError(
                        f"rag_system_config dimension mismatch: DB={cfg['embedding_dimension']}, env={expected_dim}"
                    )
                if cfg["embedding_model_name"] != expected_model:
                    raise RuntimeError(
                        f"Embedding model mismatch: DB='{cfg['embedding_model_name']}', env='{expected_model}'. "
                        f"Run app.rag.reindex to re-embed cleanly."
                    )
            else:
                c.execute(
                    "INSERT INTO rag_system_config (id, embedding_model_name, embedding_dimension) VALUES (1, %s, %s)",
                    (expected_model, expected_dim),
                )
            return {"backend": "postgres_pgvector", "dimension": expected_dim, "model": expected_model, "compatible": True}

        if conn is not None:
            return _check(conn)
        with self._pg_pool.connection() as c:
            return _check(c)

    def ping(self) -> bool:
        try:
            if self.backend_type == "postgres_pgvector" and self._pg_pool is not None:
                with self._pg_pool.connection() as conn:
                    conn.execute("SELECT 1")
                return True
            if self._sqlite_conn is not None:
                with self._sqlite_lock:
                    self._sqlite_conn.execute("SELECT 1")
                return True
        except Exception:
            return False
        return False

    def execute(self, pg_sql: str, params: Tuple[Any, ...] = (), sqlite_sql: Optional[str] = None) -> None:
        if self.backend_type == "postgres_pgvector" and self._pg_pool is not None:
            with self._pg_pool.connection() as conn:
                conn.execute(pg_sql, params)
            return
        sql = sqlite_sql or pg_sql.replace("%s", "?")
        with self._sqlite_lock:
            self._sqlite_conn.execute(sql, params)
            self._sqlite_conn.commit()

    def fetchone(self, pg_sql: str, params: Tuple[Any, ...] = (), sqlite_sql: Optional[str] = None) -> Optional[Dict[str, Any]]:
        if self.backend_type == "postgres_pgvector" and self._pg_pool is not None:
            with self._pg_pool.connection() as conn:
                row = conn.execute(pg_sql, params).fetchone()
                return dict(row) if row else None
        sql = sqlite_sql or pg_sql.replace("%s", "?")
        with self._sqlite_lock:
            row = self._sqlite_conn.execute(sql, params).fetchone()
            return dict(row) if row else None

    def fetchall(self, pg_sql: str, params: Tuple[Any, ...] = (), sqlite_sql: Optional[str] = None) -> List[Dict[str, Any]]:
        if self.backend_type == "postgres_pgvector" and self._pg_pool is not None:
            with self._pg_pool.connection() as conn:
                rows = conn.execute(pg_sql, params).fetchall()
                return [dict(r) for r in rows]
        sql = sqlite_sql or pg_sql.replace("%s", "?")
        with self._sqlite_lock:
            rows = self._sqlite_conn.execute(sql, params).fetchall()
            return [dict(r) for r in rows]


_db_manager: Optional[DatabaseManager] = None


def get_db(settings: Optional[Settings] = None) -> DatabaseManager:
    global _db_manager
    if _db_manager is None:
        _db_manager = DatabaseManager(settings or get_settings())
    return _db_manager


def reset_db_for_tests(sqlite_path: str, embedding_dim: int = 384) -> DatabaseManager:
    """Re-initializes isolated test SQLite database cleanly."""
    global _db_manager
    cfg = Settings(
        app_env="test",
        ai_tutor_storage_mode="sqlite_dev",
        database_url="",
        sqlite_dev_path=sqlite_path,
        embedding_dimension=embedding_dim,
    )
    _db_manager = DatabaseManager(cfg)
    return _db_manager
