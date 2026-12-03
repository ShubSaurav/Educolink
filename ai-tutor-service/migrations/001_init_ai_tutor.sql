-- EducoLink AI Tutor PostgreSQL + pgvector Schema Migration
-- Placeholder __EMBEDDING_DIM__ is substituted safely by the migration runner (default: 384).

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Embedding & Schema Metadata Lock
CREATE TABLE IF NOT EXISTS rag_system_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    embedding_model_name TEXT NOT NULL,
    embedding_dimension INTEGER NOT NULL CHECK (embedding_dimension BETWEEN 64 AND 4096),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Documents (Shared Academic Knowledge Base vs Private Student Notes)
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope TEXT NOT NULL CHECK (scope IN ('shared', 'private')),
    owner_id TEXT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT 'General',
    source_url TEXT,
    filename TEXT NOT NULL,
    file_hash TEXT NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/pdf',
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    page_count INTEGER NOT NULL DEFAULT 0,
    ingestion_status TEXT NOT NULL DEFAULT 'queued' CHECK (ingestion_status IN ('queued', 'processing', 'ready', 'failed')),
    ingestion_error TEXT,
    ocr_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_documents_scope_owner CHECK (
        (scope = 'shared' AND owner_id IS NULL) OR
        (scope = 'private' AND owner_id IS NOT NULL AND length(trim(owner_id)) > 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_documents_scope_owner ON documents (scope, owner_id);
CREATE INDEX IF NOT EXISTS idx_documents_subject ON documents (subject);

-- 3. Document Chunks (Hybrid Vector + PostgreSQL Full-Text Search)
CREATE TABLE IF NOT EXISTS document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    scope TEXT NOT NULL CHECK (scope IN ('shared', 'private')),
    owner_id TEXT,
    subject TEXT NOT NULL DEFAULT 'General',
    chunk_index INTEGER NOT NULL,
    page_number INTEGER NOT NULL DEFAULT 1,
    section_heading TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', coalesce(section_heading, '') || ' ' || content)) STORED,
    embedding VECTOR(__EMBEDDING_DIM__) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_chunks_scope_owner CHECK (
        (scope = 'shared' AND owner_id IS NULL) OR
        (scope = 'private' AND owner_id IS NOT NULL AND length(trim(owner_id)) > 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_chunks_scope_owner ON document_chunks (scope, owner_id);
CREATE INDEX IF NOT EXISTS idx_chunks_document_id ON document_chunks (document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_tsv ON document_chunks USING GIN (tsv);
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw ON document_chunks USING hnsw (embedding vector_cosine_ops);

-- 4. Tutor Sessions
CREATE TABLE IF NOT EXISTS tutor_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'New AI Tutor Session',
    subject TEXT NOT NULL DEFAULT 'General',
    language TEXT NOT NULL DEFAULT 'auto',
    difficulty TEXT NOT NULL DEFAULT 'adaptive',
    summary TEXT NOT NULL DEFAULT '',
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tutor_sessions_student ON tutor_sessions (student_id, updated_at DESC);

-- 5. Tutor Turns
CREATE TABLE IF NOT EXISTS tutor_turns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES tutor_sessions(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'tutor')),
    content TEXT NOT NULL,
    classified_intent TEXT,
    classified_subject TEXT,
    pedagogical_stage TEXT,
    teaching_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    socratic_question TEXT,
    progressive_hints JSONB NOT NULL DEFAULT '[]'::jsonb,
    visualization_spec JSONB,
    citations JSONB NOT NULL DEFAULT '[]'::jsonb,
    memory_links JSONB NOT NULL DEFAULT '[]'::jsonb,
    provider_used TEXT,
    model_used TEXT,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tutor_turns_session ON tutor_turns (session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_tutor_turns_student ON tutor_turns (student_id, created_at DESC);

-- 6. Concept Knowledge Graph Nodes & Edges
CREATE TABLE IF NOT EXISTS concept_nodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    difficulty_level INTEGER NOT NULL DEFAULT 2 CHECK (difficulty_level BETWEEN 1 AND 5),
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS concept_edges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_concept_id UUID NOT NULL REFERENCES concept_nodes(id) ON DELETE CASCADE,
    target_concept_id UUID NOT NULL REFERENCES concept_nodes(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL CHECK (relationship_type IN ('PREREQUISITE_OF', 'RELATED_TO', 'PART_OF', 'APPLIED_IN')),
    weight DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    CONSTRAINT uq_concept_edge UNIQUE (source_concept_id, target_concept_id, relationship_type)
);

CREATE INDEX IF NOT EXISTS idx_concept_edges_source ON concept_edges (source_concept_id);
CREATE INDEX IF NOT EXISTS idx_concept_edges_target ON concept_edges (target_concept_id);

-- 7. Structured Pedagogical Learning Events (Drives Knowledge Tracing & Memory)
CREATE TABLE IF NOT EXISTS learning_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    session_id UUID REFERENCES tutor_sessions(id) ON DELETE SET NULL,
    turn_id UUID REFERENCES tutor_turns(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'question_asked', 'concept_explained', 'hint_requested', 'hint_viewed',
            'step_advanced', 'check_answered', 'misconception_detected',
            'problem_solved', 'answer_revealed', 'visualization_interacted',
            'voice_barge_in', 'session_completed'
        )
    ),
    subject TEXT NOT NULL DEFAULT 'General',
    concept_id UUID REFERENCES concept_nodes(id) ON DELETE SET NULL,
    is_correct BOOLEAN,
    hints_used INTEGER NOT NULL DEFAULT 0,
    time_spent_sec INTEGER NOT NULL DEFAULT 0,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_events_student_time ON learning_events (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_events_concept ON learning_events (concept_id);

-- 8. Student Memory Settings (Disable / Enable Opt-Out Control)
CREATE TABLE IF NOT EXISTS student_memory_settings (
    student_id TEXT PRIMARY KEY,
    memory_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Private Student Learning Memory Items (Strictly Isolated by student_id)
CREATE TABLE IF NOT EXISTS student_memory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    memory_type TEXT NOT NULL CHECK (
        memory_type IN ('doubt', 'mistake', 'solved_problem', 'concept_understood', 'preference', 'session_summary')
    ),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'archived')),
    subject TEXT NOT NULL DEFAULT 'General',
    concept_id UUID REFERENCES concept_nodes(id) ON DELETE SET NULL,
    summary TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    embedding VECTOR(__EMBEDDING_DIM__) NOT NULL,
    source_turn_id UUID REFERENCES tutor_turns(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memory_student ON student_memory_items (student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_memory_embedding_hnsw ON student_memory_items USING hnsw (embedding vector_cosine_ops);

-- 10. Student Concept Mastery (BKT Baseline + Gated XGBoost/DKT)
CREATE TABLE IF NOT EXISTS student_concept_mastery (
    student_id TEXT NOT NULL,
    concept_id UUID NOT NULL REFERENCES concept_nodes(id) ON DELETE CASCADE,
    bkt_mastery DOUBLE PRECISION NOT NULL DEFAULT 0.25,
    xgb_mastery DOUBLE PRECISION,
    dkt_mastery DOUBLE PRECISION,
    active_model TEXT NOT NULL DEFAULT 'bkt_baseline',
    attempts INTEGER NOT NULL DEFAULT 0,
    correct_attempts INTEGER NOT NULL DEFAULT 0,
    hints_used INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    next_review_at TIMESTAMPTZ,
    last_practiced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (student_id, concept_id)
);

-- 11. Student Interactions (Knowledge Tracing Training & Inference Records)
CREATE TABLE IF NOT EXISTS student_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    concept_id UUID REFERENCES concept_nodes(id) ON DELETE SET NULL,
    question_id TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,
    time_spent_sec INTEGER NOT NULL DEFAULT 0 CHECK (time_spent_sec >= 0),
    hints_used INTEGER NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
    attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
    difficulty INTEGER NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 5),
    is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interactions_student ON student_interactions (student_id, created_at ASC);

-- 12. ML Model Versions & Evaluation Runs
CREATE TABLE IF NOT EXISTS model_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_name TEXT NOT NULL,
    version_tag TEXT NOT NULL,
    algorithm TEXT NOT NULL,
    dataset_source TEXT NOT NULL,
    dataset_hash TEXT NOT NULL,
    sample_count INTEGER NOT NULL DEFAULT 0,
    metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    artifact_path TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'gated', 'archived')),
    trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_model_version UNIQUE (model_name, version_tag)
);

CREATE TABLE IF NOT EXISTS evaluation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    eval_type TEXT NOT NULL CHECK (eval_type IN ('ml', 'rag', 'llm', 'visualization', 'voice')),
    model_version_id UUID REFERENCES model_versions(id) ON DELETE SET NULL,
    metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Per-User AI Usage Quotas & Cost Tracking Ledger
CREATE TABLE IF NOT EXISTS user_ai_usage_daily (
    student_id TEXT NOT NULL,
    usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
    requests_count INTEGER NOT NULL DEFAULT 0,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    voice_seconds INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (student_id, usage_date)
);

CREATE TABLE IF NOT EXISTS ai_usage_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    session_id UUID REFERENCES tutor_sessions(id) ON DELETE SET NULL,
    operation TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    status TEXT NOT NULL DEFAULT 'success',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_ledger_student ON ai_usage_ledger (student_id, created_at DESC);

-- 14. Student Feedback Records
CREATE TABLE IF NOT EXISTS feedback_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    turn_id UUID REFERENCES tutor_turns(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    helpful_viz BOOLEAN,
    understood_concept BOOLEAN,
    comment TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
