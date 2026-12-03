# EducoLink AI Tutor — System Architecture & Deployment Guide

## 1. Implementation Status Matrix (Honest Transparency)

| Component | Status | Notes |
| :--- | :--- | :--- |
| **EducoAssist Hub Integration & UI (`/educoassist/ai-tutor`)** | **Implemented** | Split-pane React workspace (`AiTutorCompanion.jsx`), lazy-loaded route, Claymorphism styling; existing `EducoBot`, `StudyPlanner`, `VoiceChat`, and `Professor Alex` preserved untouched. |
| **Authenticated Express Gateway (`/api/ai-tutor/*`)** | **Implemented** | Enforces JWT `requireAuth` + `requireRole('learner')`, `express-rate-limit` burst limits, Multer upload filter, and signs `X-Internal-Secret` + `X-Student-Id`. |
| **Hybrid Academic RAG & Private Isolation** | **Implemented** | Configurable `EMBEDDING_DIMENSION` + startup `pgvector` compatibility validator, PDF + OCR (`pytesseract` fallback), metadata-aware chunking, hybrid vector + FTS + reranking, shared vs `owner_id` isolation, and strict citation refusal mode. |
| **Structured Learning Events & Memory Controls** | **Implemented** | `learning_events` telemetry table + full student controls to **view, edit/correct, delete, clear all, or disable** personal memory (`student_memory_settings`). |
| **Concept Knowledge Graph** | **Implemented** | `concept_nodes` + `concept_edges` (`PREREQUISITE_OF`, `RELATED_TO`, `PART_OF`, `APPLIED_IN`) across DSA, Programming, OOP, DBMS, OS, Computer Networks, and Mathematics. |
| **Safe Structured Visualization Engine** | **Implemented** | Pydantic + Zod discriminated schemas for DSA arrays/trees/graphs/DP, code traces, Plotly+KaTeX math plots, React Flow network diagrams, concept graphs, and universal fallback cards (`eval` prohibited). |
| **ML Question Classifier & Knowledge Tracing** | **Implemented (with Gating)** | Trained Scikit-learn Question Classifier (`.joblib` saved) + **BKT baseline** live on Day 1. XGBoost/DKT remain **gated** until `>= 2,000` real interactions (`>= 50` students). |
| **External Cloud LLMs (Gemini / OpenAI / OpenAI-Compat)** | **Requires API Credentials** | Provider adapter + Redis circuit breaker (`3 failures -> 60s open`) + daily token/cost quotas ready; uses deterministic offline Socratic scaffold when API keys are blank. |
| **LiveKit WebRTC Voice Worker (`ai-tutor-*` rooms)** | **Requires API Credentials** | Token endpoint (`/api/ai-tutor/voice/token`) & worker (`livekit_worker.py`) ready; seamlessly uses browser Web Speech + SSE + SpeechSynthesis fallback with barge-in when LiveKit keys are blank. |
| **PyTorch DKT / Transformer / LoRA / Manim Render** | **Optional / Research Experiment** | Scripts provided under `ai-tutor-service/ml/experiments/` and `app/visualizations/manim_templates.py`; requires `requirements-experiments.txt` and real training volume. |

---

## 2. Service Topology

- **React 19 Frontend (`frontend/`, `:5000`):** Lazy-loads `AiTutorCompanion.jsx` at `/educoassist/ai-tutor`. Never communicates directly with FastAPI without passing through Express auth (or LiveKit signed tokens).
- **Node.js Express Gateway (`backend/`, `:5001`):** Preserves MongoDB / `db.json` for all core EducoLink workflows while verifying JWTs and rate-limiting `/api/ai-tutor/*`.
- **Python FastAPI AI Microservice (`ai-tutor-service/`, `:8001`):** Hosts RAG, Knowledge Graph, ML inference, LLM Teaching Planner, Token Budgeter, and Voice adapter.
- **PostgreSQL 16 + `pgvector` (`:5432`):** Dedicated database for AI Tutor tables (`001_init_ai_tutor.sql`), verified at startup via `validate_pgvector_compatibility()`. In non-production dev without a Postgres daemon, falls back explicitly to SQLite dev storage (`AI_TUTOR_STORAGE_MODE=auto`).
- **Redis 7 (`:6379`) + RQ Worker:** Persists with AOF (`appendfsync everysec`) + RDB snapshots; powers async PDF/OCR ingestion queues (`ai_tutor_ingestion`), provider circuit breakers, and barge-in flags.

---

## 3. Local Setup & Run Commands

### Option A: Full Docker Stack (Recommended for Production / PostgreSQL + pgvector + Redis)
1. Copy `.env.example` files without committing secrets:
   ```bash
   cp backend/.env.example backend/.env
   cp ai-tutor-service/.env.example ai-tutor-service/.env
   ```
2. Launch all services:
   ```bash
   docker compose up --build
   ```
   - Frontend: `http://localhost:5000`
   - Node API Gateway: `http://localhost:5001/api/health`
   - FastAPI AI Tutor Readiness: `http://localhost:8001/health/ready`
   - Prometheus Metrics: `http://localhost:8001/metrics`

### Option B: Local Non-Docker Development
1. Start FastAPI AI Tutor service:
   ```bash
   cd ai-tutor-service
   .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8001
   ```
2. Start Node.js backend:
   ```bash
   cd backend
   npm run dev
   ```
3. Start React frontend:
   ```bash
   cd frontend
   npm run dev
   ```

---

## 4. Production Backup, Restore & Monitoring

- **Automated PostgreSQL Backups:** `postgres-backup` container executes `ai-tutor-service/ops/backup_postgres.sh` daily using `pg_dump -Fc` with SHA-256 checksums and 7-day retention.
- **Manual Restore:**
  ```bash
  ./ai-tutor-service/ops/restore_postgres.sh /backups/educolink_ai_tutor_YYYYMMDDTHHMMSSZ.dump "$DATABASE_URL"
  ```
- **Embedding Model / Dimension Upgrade:**
  Update `EMBEDDING_MODEL_NAME` and `EMBEDDING_DIMENSION` only after running the reversible re-index utility:
  ```bash
  python -m app.rag.reindex --target-model BAAI/bge-m3 --target-dim 1024
  ```
- **Monitoring:** Scrape `GET /metrics` (Prometheus counters & latency sums) and check `GET /health/ready` (DB pool, `pgvector` schema check, Redis ping, embedding dim, ML artifacts).
