# EducoLink AI — Interactive AI Learning Companion
# Revised Repository Audit & Phased Implementation Plan (v2)

> **Document Status:** Revised Pre-Implementation Architectural Plan (Awaiting Approval — Zero application code modified yet)  
> **Target Module:** Independent sub-module inside **EducoAssist** -> **AI Tutor Companion** (`/educoassist/ai-tutor`)  
> **Core Rule:** Strict backward compatibility. Zero deletion, renaming, breaking, or migration of existing EducoLink modules, routes, auth, or MongoDB/`db.json` workflows.

---

## A. Complete Repository Inspection

The EducoLink workspace (`/Users/shubsaurav/Documents/EDUCOLINK`) consists of four primary components plus root orchestration scripts:

1. **`frontend/`** — Vite + React 19 Single-Page Application (`src/pages/`, `src/components/`, `src/context/`, `src/services/`, `src/styles/`, `src/utils/`).
2. **`backend/`** — Node.js ES-Module Express API + Socket.IO server (`server.js`, `src/app.js`, `src/routes/`, `src/middleware/`, `src/lib/`, `src/constants/`, `data/db.json`, `uploads/`).
3. **`agent/`** — Isolated Python LiveKit real-time voice agent (`agent.py`, `requirements.txt`, Python 3.14 venv) powering Professor Alex LiveKit rooms.
4. **`browser-extension/`** — Chrome Manifest V3 extension (`manifest.json`, `scripts/`) for Smart Workspace tab monitoring and framing.
5. **Root Orchestration** — `docker-compose.yml` (`frontend` on `:5000`, `backend` on `:5001`), `render.yaml`, `DEPLOYMENT.md`, `DESIGN_OVERHAUL.md`.

Verified host runtime capabilities:
- Node.js `v20.19.6`, Python `3.14.2`, Docker CLI (`/usr/local/bin/docker`).

---

## B. Existing EducoLink Architecture

| Layer | Observed Implementation | Verified Source Files |
| :--- | :--- | :--- |
| **Frontend Core** | React `19.2.4`, Vite `8.0.1`, React Router DOM `7.13.2`, Framer Motion `12.38.0`, Axios `1.13.6`, Socket.IO Client `4.8.3`, LiveKit Client `2.22.3`, Three.js `0.186.0`, `pdfjs-dist`, `jspdf`, `pdf-lib`, `react-icons` | `frontend/package.json`, `frontend/vite.config.js`, `frontend/src/App.jsx`, `frontend/src/main.jsx` |
| **Frontend Contexts & Global Guards** | `AuthContext` (`user`, `token`, `loading`, tab-close notify), `IdleProvider` (Socket.IO idle tracking), `ServerWarmupSentinel`, `GlobalFocusLock` (full-screen parental focus lock), `PremiumRoute` (checks `user` + blocks `wellwisher` from learner routes; dev fallback `import.meta.env.DEV`) | `frontend/src/context/AuthContext.jsx`, `frontend/src/context/IdleContext.jsx`, `frontend/src/components/PremiumRoute.jsx`, `frontend/src/components/common/GlobalFocusLock.jsx` |
| **Design System** | Claymorphism ("The Tactile Scholar"): `Plus Jakarta Sans`, Primary Lavender (`#574db3`, `#9c93fe`, `#4a40a6`), Secondary Mint/Teal (`#00685a`, `#93f4e0`), Tertiary Coral (`#864a4b`), Surface (`#f3f7fb`) | `frontend/src/index.css`, `frontend/src/styles/modules.css`, `frontend/src/styles/layout.css` |
| **Backend Server** | Express `4.21.1` + Socket.IO `4.8.3` HTTP server (`PORT=5001`), CORS whitelist via `CORS_ORIGINS`, JSON/urlencoded limit `50mb`, `/uploads` static serving | `backend/package.json`, `backend/server.js`, `backend/src/app.js` |
| **API Route Groups** | `/api/auth`, `/api` (`billing`, `learner`, `wellwisher`, `messages`, `calls`, `content`, `files`, `roadmap`), `/api/user`, `/api/livekit`, `/api/music` | `backend/src/app.js` |
| **Authentication** | JWT signed with `JWT_SECRET` (7-day expiry) in `backend/src/lib/token.js`; `requireAuth`, `requireRole(...roles)`, `requirePremium` in `backend/src/middleware/auth.js`; `toPublicUser` in `backend/src/lib/publicUser.js` | `backend/src/middleware/auth.js`, `backend/src/routes/auth.routes.js`, `backend/src/lib/token.js` |
| **Primary Database** | MongoDB native driver (`users`, `roadmaps` collections) with automatic flat-file fallback `backend/data/db.json` (`users`, `tasks`, `sosRequests`, `taskSubmissions`, `messages`, `sessionLogs`, `roadmaps`) | `backend/src/lib/mongo.js`, `backend/src/lib/db.js` |
| **LLM Gateway** | Multi-provider fallback chain (`tokenrouter`, `deepseek`, `glm`, `kimi`, `groq`, `openrouter`, `gemini`) via `AI_FALLBACK_ORDER` with `askAI()`, `streamAI()`, `extractJSON()`, `cleanAIResponse()` | `backend/src/lib/ai.js`, `backend/.env.example` |
| **LiveKit Voice** | `livekit-server-sdk` token generator (`POST /api/livekit/token`, `GET /api/livekit/status`) + `agent/agent.py` worker (`alex-classroom` room, `WHITEBOARD_UPDATE` data packet) | `backend/src/routes/livekit.routes.js`, `agent/agent.py`, `frontend/src/pages/AvatarChat.jsx` |

---

## C. Inspection of EducoAssist & Existing Sub-Modules

EducoAssist is mounted at `/educoassist` inside `<Layout>` and `<PremiumRoute>` (`frontend/src/pages/EducoAssist.jsx`):
1. **EducoBot** (`mode === 'chat'`, `card-educobot`) — Modal chat workbench (`.eb-chat-overlay`) with `localStorage` session persistence (`educobot_chat_sessions`) calling `POST /api/ai/ask`.
2. **Study Planner** (`mode === 'plan'`, `card-planner`) — Embeds `<StudyPlanner isEmbedded={true} />` backed by `/api/roadmap/*`.
3. **Voice Chat** (`voiceChatOpen`, `card-voice`) — Web Speech API modal calling `POST /api/ai/ask`.
4. **Professor Alex** (`/educoassist/avatar`, `card-avatar`) — Navigates to `AvatarChat.jsx`, integrating `Avatar3DCanvas` / `CartoonAvatar`, wake-word detection, Web Speech + LiveKit (`/api/livekit/token`), `askEducoAssist(..., { mode: 'avatar' })`, and `generateSmartboardPDF`.

Backend EducoAssist endpoints (`backend/src/routes/content.routes.js`, `files.routes.js`):
- `POST /api/ai/ask`, `POST /api/ai/ask/stream` (SSE), `POST /api/ai/syllabus-analyze` (Multer 15 MB + `pdf-parse`).
- `GET /api/files`, `POST /api/files/upload`, `POST /api/files/save-ai-note`, `DELETE /api/files/:filename` (local `backend/uploads/`).

---

## D. Reusable Services & Components Identified

- **Frontend:** `useAuth()` (`user`, `token`), `<PremiumRoute>`, `API_BASE_URL`, `authorizedJson()`, `FloatingParticles`, `GradientMesh`, `IllustrationMind`, Claymorphism CSS classes (`.module-page`, `.module-hero`, `.feature-card.holo-card`, `.sp-top-bar`, `.sp-btn-back`, `.btn-primary`, `.btn-secondary`), `livekit-client`, `framer-motion`.
- **Backend:** `requireAuth`, `requireRole('learner')`, `extractJSON()`, `cleanAIResponse()`, `livekit-server-sdk` config (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`).

---

## E. Architecture Conflicts & Technical Constraints

1. **Unauthenticated Legacy `/api/files/*`:** `files.routes.js` has no auth or ownership filtering. **Resolution:** Keep `/api/files/*` untouched for legacy Notes Hub compatibility; handle all AI Tutor uploads strictly through new JWT-protected `/api/ai-tutor/documents/*` endpoints with isolated storage and PostgreSQL `owner_id` isolation.
2. **Dev Fallback User in `PremiumRoute.jsx`:** `PremiumRoute` synthesizes `dev-user` in `import.meta.env.DEV` without a JWT, while Node `requireAuth` rejects missing JWTs. **Resolution:** Keep `PremiumRoute.jsx` untouched; `AiTutorCompanion.jsx` checks for a valid `token` and prompts login cleanly if absent.
3. **Python ML/RAG Dependencies vs. Lightweight Node Server:** **Resolution:** Isolate all Python ML (`scikit-learn`, `xgboost`, `torch`, `transformers`), RAG (`sentence-transformers`, `pymupdf`, `pytesseract`), and FastAPI logic inside `ai-tutor-service/`.
4. **LiveKit Room Collision with Professor Alex:** `agent/agent.py` serves Professor Alex (`alex-classroom`). **Resolution:** Use a dedicated `ai-tutor-*` room namespace and a separate Python LiveKit tutor worker inside `ai-tutor-service/` so Professor Alex is untouched.
5. **Frontend Bundle Size:** Adding `@xyflow/react`, `plotly.js-dist-min`, and `katex` directly to the main chunk would inflate initial load. **Resolution:** Lazy-load `AiTutorCompanion.jsx` via `React.lazy()` and `Suspense` in `App.jsx`.

---

## F. Proposed Architecture & Core Sub-Systems

```
Existing React 19 Frontend (/educoassist/ai-tutor - Lazy Loaded)
   ├── ConversationPanel + TeachingStepPanel + SessionSidebar
   ├── VoiceController (Primary: LiveKit WebRTC + DataChannel | Fallback: Web Speech + SSE)
   └── Right Panel: Visual Lab (Validated JSON Renderers) & Learning Memory (CRUD + Events + Mastery)
          │                                       ▲
          │ REST / SSE (JWT Bearer)               │ WebRTC Audio + DataPackets
          ▼                                       │
Existing Node.js Express Gateway (:5001)          │
   ├── Verifies JWT (requireAuth + requireRole('learner'))
   ├── Derives student_id strictly from JWT (never trusts client body)
   ├── Enforces Express/Redis rate limits & file validation
   ├── Mints scoped LiveKit tokens (/api/ai-tutor/voice/token -> ai-tutor-* rooms)
   └── Forwards X-Student-Id + X-Internal-Secret ─┼──► LiveKit Server (Existing Infra)
                                                  │           ▲
          ▼                                       ▼           │
Python FastAPI AI & ML Service (:8001) [ai-tutor-service/] ───┘ (LiveKit AI Tutor Worker)
   ├── Configurable Embedding Manager + Startup pgvector Dimension Validator
   ├── Hybrid RAG Engine (pgvector + PostgreSQL FTS + Cross-Encoder Rerank)
   ├── Structured Learning Events + Student Memory CRUD & Opt-Out Controls
   ├── Knowledge Graph (concept_nodes / concept_edges)
   ├── ML Inference Router (Sklearn Classifier, BKT Day-1 Baseline -> Gated XGBoost/DKT, Ranker)
   ├── LLM Teaching Planner + Token/Cost Budgeter + Redis Circuit-Breaker Fallback
   └── Safe Visualization Spec Builder (Pydantic strict union schemas; no eval/exec)
          │                                       │
          ▼                                       ▼
PostgreSQL 16 + pgvector (:5432)           Redis 7 (AOF+RDB :6379) + RQ Worker
   ├── 13 Tables + Daily pg_dump Backups      ├── Async PDF/OCR/Embedding Jobs
   └── Shared KB vs. Private Student Data     └── Rate Limits, Token Quotas, Circuit Breakers
```

### Key Architectural Additions (Addressing All 8 Requirements)

#### 1. Configurable Embedding Dimensions & `pgvector` Compatibility Validation
- **Configuration (`ai-tutor-service/.env.example`):**
  - `EMBEDDING_MODEL_NAME` (default: `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` for EN/HI/Hinglish)
  - `EMBEDDING_DIMENSION` (default: `384`; e.g., `1024` for `BAAI/bge-m3`, `768` for `all-mpnet-base-v2`, `1536` for OpenAI `text-embedding-3-small`)
- **Migration & Startup Preflight Validator (`app/rag/embeddings.py` & `app/db/postgres.py`):**
  - Migration SQL renders `VECTOR(${EMBEDDING_DIMENSION})` using the configured integer dimension (`128 <= dim <= 4096`), and stores active `{ model_name, dimension }` in a `rag_system_config` metadata table.
  - On FastAPI startup (`/health/ready` check), the service:
    1. Verifies the loaded embedding model's actual output dimension (`model.get_sentence_embedding_dimension() == EMBEDDING_DIMENSION`).
    2. Queries PostgreSQL `pg_attribute` (`format_type(atttypid, atttypmod)`) on `document_chunks.embedding` and `student_memory_items.embedding` to confirm `vector(<dim>)` matches `EMBEDDING_DIMENSION` and `rag_system_config.model_name` matches `EMBEDDING_MODEL_NAME`.
    3. **Fails fast with a clear actionable error** if mismatched (preventing silent dimension crashes or corrupted mixed-model vectors), directing the operator to run the included reversible re-indexing CLI (`python -m app.rag.reindex --target-model ... --target-dim ...`).

#### 2. Student Memory Controls & Structured Learning Events
- **Structured Learning Events (`learning_events` table):**
  - Every tutoring turn emits structured, typed behavioral events rather than relying solely on raw conversation text:
    - `event_type`: `question_asked`, `concept_explained`, `hint_requested`, `hint_viewed`, `step_advanced`, `check_answered`, `misconception_detected`, `problem_solved`, `answer_revealed`, `visualization_interacted`, `voice_barge_in`, `session_completed`.
    - Fields: `id`, `student_id`, `session_id`, `turn_id`, `event_type`, `subject`, `concept_id`, `is_correct` (nullable bool), `hints_used`, `time_spent_sec`, `metadata_json`, `created_at`.
  - These structured events directly drive BKT/XGBoost knowledge tracing, adaptive difficulty, weak-area detection, and memory item extraction.
- **Full Student Memory Privacy & Controls (`student_memory_settings` + `student_memory_items`):**
  - **Disable / Enable Memory:** `GET /api/ai-tutor/memory/settings` and `PATCH /api/ai-tutor/memory/settings` (`{ memory_enabled: boolean }`). When `memory_enabled = false`, the tutor neither retrieves from nor writes new entries to `student_memory_items` (operating in strict session-only ephemeral mode).
  - **View Memory:** `GET /api/ai-tutor/memory?type=&subject=&search=&limit=&offset=` lists all stored doubts, misconceptions, solved problems, and session summaries belonging solely to `req.auth.userId`.
  - **Edit / Correct Memory:** `PATCH /api/ai-tutor/memory/:memoryId` lets a student edit summary/details or mark a misconception resolved (`status = 'resolved'`), automatically recomputing its vector embedding so future retrieval stays accurate.
  - **Delete / Clear Memory:** `DELETE /api/ai-tutor/memory/:memoryId` removes a single memory item; `DELETE /api/ai-tutor/memory` wipes all private memory items for that student.
  - UI exposes these controls directly inside `LearningMemoryPanel.jsx` (Memory On/Off toggle, inline Edit modal, per-item Delete, and "Clear All My Memory" confirmation).

#### 3. ML Dataset Sources, Licenses, Labeling Strategy, Minimum Samples & Quality Checks
Every model strictly separates **pre-existing open datasets / curated internal seed data** from **real student interaction telemetry**, and stores dataset provenance + hashes in `model_versions`.

| Model | Dataset Sources & Licenses | Labeling Strategy | Minimum Sample Requirements | Automated Data Quality Checks |
| :--- | :--- | :--- | :--- | :--- |
| **Model 1: Question Classifier** (`intent` + `subject`) | 1. Project-authored English + Hinglish academic question corpus (`CC0` / EducoLink MIT internal seed, explicitly tagged `source='curated_seed'`).<br>2. Optional public open-licensed STEM Q&A prompts (e.g., SocraticQA/GSM8K/SciQ under MIT/Apache-2.0 for English math/CS/science prompts; no scraping of copyrighted textbooks). | Dual taxonomy: 8 intents (`conceptual_explanation`, `numerical_problem`, `code_debugging`, `algorithm_tracing`, `formula_explanation`, `programming_problem`, `theory_question`, `diagram_explanation`) + 7 subjects (`DSA`, `Programming`, `OOP`, `DBMS`, `OS`, `Computer Networks`, `Mathematics`). Explicit annotation rubric; two-pass validation; `Cohen's kappa >= 0.80` for human batches. | **>= 1,200** labeled samples total (`>= 100` per intent class, `>= 120` per subject, `>= 25%` Hinglish/Hindi coverage) with stratified `70% / 15% / 15%` train/val/test split. | Exact & near-duplicate removal (TF-IDF cosine `> 0.95` blocked across splits to prevent leakage); length bounds (`3..512` words); UTF-8 check; PII regex scrub (emails/phones); assert min class count `>= 50`. |
| **Model 2: Student Knowledge Tracing** (`BKT` -> `XGBoost` -> `PyTorch DKT`) | 1. **Offline research benchmark:** Open educational interaction logs (e.g., ASSISTments 2009/2012 or EdNet open research subset under original academic license, strictly attributed and never reported as EducoLink live performance).<br>2. **Production training:** Consented, anonymized EducoLink `learning_events` + `student_interactions`.<br>3. Synthetic sequences marked `synthetic_bootstrap` strictly for unit tests only. | Binary ground truth `is_correct` from verified Socratic check-in answers and practice submissions. Censored/abandoned turns flagged and excluded from accuracy labels. Sequential order preserved per `(student_id, concept_id)`. | **BKT Baseline:** Active Day 1 with pedagogical priors; EM parameter fit at `>= 200` real interactions/subject.<br>**XGBoost Activation Gate:** `>= 2,000` real interactions across `>= 50` students + beats BKT on `GroupShuffleSplit` test ROC-AUC by `>= +0.02`.<br>**PyTorch DKT Gate:** `>= 10,000` real sequential logs across `>= 200` students (seq len `>= 10`) + beats XGBoost AUC/LogLoss. | Strict `GroupShuffleSplit` by `student_id` (zero student leakage); monotonic timestamp check; reject null/negative `time_spent_sec`; cap outliers (`<= 1800s`); deduplicate rapid double-clicks (`< 2s`). |
| **Model 3: Personalized Question Ranker** | 1. Curated multi-difficulty question bank (`difficulty 1..5`, mapped to `concept_nodes`).<br>2. Logged impression/attempt outcomes (`learning_events` + `student_interactions`). | Relevance score `y in {0, 1, 2}` derived from Zone of Proximal Development (`0.55 <= p_correct <= 0.80`), completion without hint-dependency, and positive post-attempt mastery gain. | **Heuristic ZPD + Prerequisite + Spaced-Repetition Ranker** active Day 1.<br>**XGBoost LambdaMART Ranker Gate:** `>= 1,500` logged impression-outcome pairs across `>= 40` students + beats heuristic on held-out `nDCG@5`. | Verify every `question_id` maps to valid active `concept_id`; check no broken prerequisite cycles (DAG validation); enforce diversity across subtopics. |

#### 4. BKT Day-1 Baseline & Gated Activation Policy for XGBoost / DKT
- **Knowledge Tracing Router (`app/ml/inference.py`):**
  - On startup and each training promotion run, the router checks `model_versions` + real validated interaction counts (`WHERE is_synthetic = FALSE`) in PostgreSQL.
  - **Day-1 Default:** **Bayesian Knowledge Tracing (BKT)** runs live for every student and concept using transparent mastery updates:
    - $P(L_t | \text{obs})$ posterior update with `p_init`, `p_transit`, `p_slip`, `p_guess` + time-decay forgetting factor for spaced repetition.
  - **Gated Promotion:** `XGBoost` and `PyTorch DKT` are implemented cleanly with reproducible scripts and evaluation metrics, but remain **`status = 'gated'`** for live student routing until the exact minimum real-data sample thresholds and held-out benchmark superiority gates above are met and logged in `evaluation_runs`. API responses include `knowledge_model_used` (`"bkt_baseline"` | `"xgboost_vX"` | `"dkt_vX"`).

#### 5. Single Primary Real-Time Voice Transport & LiveKit Integration
- **Single Primary Architecture:** **LiveKit WebRTC** (reusing EducoLink's existing `livekit-server-sdk` + `livekit-client`) paired with a new **Python LiveKit AI Tutor Worker** (`ai-tutor-service/app/voice/livekit_worker.py`).
- **Integration with Existing LiveKit Infrastructure without Breaking Professor Alex:**
  1. `backend/src/routes/livekit.routes.js` and `agent/agent.py` (Professor Alex, `roomName = "alex-classroom"`) remain **100% untouched**.
  2. New endpoint `POST /api/ai-tutor/voice/token` (in `aiTutor.routes.js`) verifies the learner's JWT, validates `session_id` ownership, and mints a LiveKit token scoped strictly to `roomName = "ai-tutor-<student_hash>-<session_id>"` (`agent_name = "educolink-ai-tutor"`).
  3. The LiveKit Worker joins `ai-tutor-*` rooms, receives student WebRTC Opus audio, runs Silero/energy VAD + STT (`stt_adapter`), invokes the **exact same AI Tutor Teaching Planner** (RAG + Memory + ML + Visualization Builder), streams TTS audio back over the WebRTC audio track, and publishes typed `DataPacket` JSON events (`TRANSCRIPT_DELTA`, `TUTOR_TURN`, `VIZ_SPEC`, `STEP_SYNC`, `INTERRUPT_ACK`) to `VoiceController.jsx`.
  4. **Barge-In / Interruption Flow:** When LiveKit VAD detects student speech during active TTS playback, the worker immediately aborts TTS track publication + cancels the in-flight LLM stream, sends `INTERRUPT_ACK` via DataPacket, preserves prior `tutor_turns`, logs a `voice_barge_in` learning event, and processes the interruption query.
- **Zero-Credential Graceful Fallback:** When `LIVEKIT_URL` / `LIVEKIT_API_KEY` or cloud STT/TTS keys are absent, `GET /api/ai-tutor/voice/status` reports `mode: "browser_fallback"` and `VoiceController.jsx` seamlessly uses browser `SpeechRecognition` (`en-IN` / `hi-IN`) + `AnalyserNode` VAD barge-in + SSE streaming (`/api/ai-tutor/chat/stream`) + `window.speechSynthesis`. (One unified frontend state machine handles both LiveKit events and fallback events.)

#### 6. Strict JSON Visualization Schemas & Sample Payloads
Zero arbitrary code (`eval`, `new Function`, or LLM-written Python/JS execution) is permitted. Both backend Pydantic (`app/schemas/visualization.py`) and frontend Zod (`visualization/schema.js`) validate a strict discriminated union keyed by `viz_type`.

**Common Envelope Fields:**
`schema_version` (`"1.0"`), `viz_id` (str), `viz_type` (enum), `title` (str), `subject` (str), `total_steps` (int >= 1), `steps` (list of step frames synced via `step_number` to `teaching_steps`), `fallback_summary` (str).

##### Sample Payload 1: `dsa_array_pointers` (Binary Search / Sorting / Arrays / Two Pointers)
```json
{
  "schema_version": "1.0",
  "viz_id": "viz_bs_01",
  "viz_type": "dsa_array_pointers",
  "title": "Binary Search on Sorted Array",
  "subject": "DSA",
  "total_steps": 2,
  "fallback_summary": "Divide sorted array in half by comparing target 23 with mid element.",
  "steps": [
    {
      "step_number": 1,
      "caption": "Initialize low=0, high=6, mid=3 (value 16 < 23, discard left half).",
      "array": [4, 8, 12, 16, 23, 38, 56],
      "pointers": { "low": 0, "mid": 3, "high": 6 },
      "active_indices": [3],
      "eliminated_indices": [],
      "found_index": null
    },
    {
      "step_number": 2,
      "caption": "Move low=4, mid=5 (38 > 23), next narrow to index 4.",
      "array": [4, 8, 12, 16, 23, 38, 56],
      "pointers": { "low": 4, "mid": 5, "high": 6 },
      "active_indices": [5],
      "eliminated_indices": [0, 1, 2, 3],
      "found_index": null
    }
  ]
}
```

##### Sample Payload 2: `dsa_tree_graph` (Binary Trees / BFS / DFS / Linked List / Stack / Queue)
```json
{
  "schema_version": "1.0",
  "viz_id": "viz_bfs_01",
  "viz_type": "dsa_tree_graph",
  "title": "Graph BFS Traversal",
  "subject": "DSA",
  "directed": false,
  "total_steps": 1,
  "fallback_summary": "BFS visits neighbors level-by-level using a FIFO queue.",
  "nodes": [
    { "id": "A", "label": "A", "x": 160, "y": 40 },
    { "id": "B", "label": "B", "x": 80, "y": 140 },
    { "id": "C", "label": "C", "x": 240, "y": 140 }
  ],
  "edges": [
    { "source": "A", "target": "B", "weight": null },
    { "source": "A", "target": "C", "weight": null }
  ],
  "steps": [
    {
      "step_number": 1,
      "caption": "Pop A from queue, mark visited, enqueue neighbors B and C.",
      "active_node": "A",
      "visited_nodes": ["A"],
      "frontier_structure": { "label": "Queue", "items": ["B", "C"] }
    }
  ]
}
```

##### Sample Payload 3: `dsa_dp_table` (Dynamic Programming)
```json
{
  "schema_version": "1.0",
  "viz_id": "viz_dp_01",
  "viz_type": "dsa_dp_table",
  "title": "0/1 Knapsack DP Table",
  "subject": "DSA",
  "row_headers": ["Item 0", "Item 1 (w=2,v=3)"],
  "col_headers": ["W=0", "W=1", "W=2", "W=3"],
  "recurrence_katex": "dp[i][w] = \\max(dp[i-1][w],\\; v_i + dp[i-1][w-w_i])",
  "total_steps": 1,
  "fallback_summary": "At capacity W=2, including Item 1 yields value 3 > 0.",
  "steps": [
    {
      "step_number": 1,
      "caption": "Fill dp[1][2] using dp[0][2] and dp[0][0] + 3.",
      "matrix": [[0, 0, 0, 0], [0, 0, 3, null]],
      "target_cell": [1, 2],
      "dependency_cells": [[0, 2], [0, 0]]
    }
  ]
}
```

##### Sample Payload 4: `code_execution_trace` (Programming / Recursion / Call Stack / OOP)
```json
{
  "schema_version": "1.0",
  "viz_id": "viz_code_01",
  "viz_type": "code_execution_trace",
  "title": "Recursive Factorial Trace",
  "subject": "Programming",
  "language": "python",
  "code_lines": [
    "def fact(n):",
    "    if n <= 1: return 1",
    "    return n * fact(n - 1)",
    "res = fact(3)"
  ],
  "total_steps": 2,
  "fallback_summary": "Each recursive call pushes a frame onto the call stack until base case n <= 1.",
  "steps": [
    {
      "step_number": 1,
      "caption": "Call fact(3) pauses at line 3 waiting for fact(2).",
      "active_line": 3,
      "variables": { "n": 3 },
      "call_stack": [{ "fn": "fact", "args": { "n": 3 }, "status": "waiting" }]
    },
    {
      "step_number": 2,
      "caption": "Base case reached in fact(1), returns 1 up the stack.",
      "active_line": 2,
      "variables": { "n": 1 },
      "call_stack": [
        { "fn": "fact", "args": { "n": 3 }, "status": "waiting" },
        { "fn": "fact", "args": { "n": 2 }, "status": "waiting" },
        { "fn": "fact", "args": { "n": 1 }, "status": "returning 1" }
      ]
    }
  ]
}
```

##### Sample Payload 5: `math_plot` (Functions, Derivatives, Integrals, Vectors, Geometry)
```json
{
  "schema_version": "1.0",
  "viz_id": "viz_math_01",
  "viz_type": "math_plot",
  "title": "Derivative as Tangent Slope on f(x) = x^2",
  "subject": "Mathematics",
  "x_range": [-4, 4],
  "y_range": [-1, 16],
  "equation_katex": "f(x) = x^2,\\quad f'(x) = 2x",
  "total_steps": 1,
  "fallback_summary": "At x=2, f(2)=4 and the tangent line has slope 4.",
  "steps": [
    {
      "step_number": 1,
      "caption": "Tangent line at x = 2 has slope f'(2) = 4.",
      "series": [
        { "label": "f(x) = x^2", "kind": "curve", "points": [[-2, 4], [-1, 1], [0, 0], [1, 1], [2, 4], [3, 9]], "color": "#574db3" },
        { "label": "Tangent at x=2", "kind": "line", "points": [[0, -4], [2, 4], [3, 8]], "color": "#00685a" }
      ],
      "markers": [{ "x": 2, "y": 4, "label": "(2, 4), slope=4" }],
      "shaded_area": null
    }
  ]
}
```

##### Sample Payload 6: `network_diagram` (OSI, TCP Handshake, Packet Routing, HTTP, OS)
```json
{
  "schema_version": "1.0",
  "viz_id": "viz_net_01",
  "viz_type": "network_diagram",
  "title": "TCP 3-Way Handshake",
  "subject": "Computer Networks",
  "total_steps": 2,
  "fallback_summary": "Client sends SYN, Server replies SYN-ACK, Client confirms with ACK.",
  "nodes": [
    { "id": "client", "label": "Client (Port 51234)", "role": "host", "x": 60, "y": 100 },
    { "id": "server", "label": "Server (Port 443)", "role": "server", "x": 360, "y": 100 }
  ],
  "edges": [
    { "id": "e1", "source": "client", "target": "server", "label": "Network Link" }
  ],
  "steps": [
    {
      "step_number": 1,
      "caption": "Client initiates connection with SYN (seq=100).",
      "active_edge_id": "e1",
      "packet": { "from": "client", "to": "server", "label": "SYN (seq=100)", "protocol": "TCP" },
      "node_states": { "client": "SYN_SENT", "server": "LISTEN" }
    },
    {
      "step_number": 2,
      "caption": "Server responds with SYN-ACK (seq=300, ack=101).",
      "active_edge_id": "e1",
      "packet": { "from": "server", "to": "client", "label": "SYN-ACK (seq=300, ack=101)", "protocol": "TCP" },
      "node_states": { "client": "SYN_SENT", "server": "SYN_RCVD" }
    }
  ]
}
```

##### Sample Payload 7: `concept_graph` & `fallback_concept_cards`
- `concept_graph`: `{ schema_version, viz_id, viz_type: "concept_graph", title, subject, total_steps, nodes: [{ id, label, mastery_pct, status }], edges: [{ source, target, relationship }], steps: [{ step_number, caption, focus_node_id }] }`
- `fallback_concept_cards`: `{ schema_version, viz_id, viz_type: "fallback_concept_cards", title, subject, total_steps, fallback_summary, steps: [{ step_number, caption, heading, bullets: [], katex_formula }] }` (auto-selected whenever a topic lacks a specialized visualizer or if secondary validation downgrades a malformed spec).

#### 7. Production Deployment Requirements
- **PostgreSQL Backups & Recovery (`docker-compose.yml` + `ai-tutor-service/ops/`):**
  - Dedicated `postgres-backup` scheduled job/script (`pg_dump -Fc --no-owner` compressed custom archive) writing to `/backups` volume with 7-day daily / 4-week retention + restore verification script (`ops/restore_postgres.sh`).
- **Redis Persistence:**
  - `redis:7-alpine` configured with `--appendonly yes --appendfsync everysec --save 900 1 --save 300 10` backed by persistent Docker volume `redis_data`.
- **Health Checks (Liveness & Readiness):**
  - FastAPI: `GET /health/live` (process alive) and `GET /health/ready` (verifies Postgres pool, `pgvector` extension, Redis ping, embedding dimension match, active ML model artifact loaded).
  - Node Gateway: `GET /api/ai-tutor/health` (checks Express + upstream FastAPI `/health/ready`).
  - Docker Compose `healthcheck:` directives on `postgres`, `redis`, `ai-tutor-service`, `backend`, and `frontend`.
- **Structured Logging & Monitoring:**
  - JSON structured logs (`timestamp`, `level`, `service`, `request_id`, `student_id_hash`, `session_id`, `latency_ms`, `provider`, `model`, `tokens_in`, `tokens_out`, `status_code`) without logging raw PII or secrets.
  - Prometheus metrics endpoint on FastAPI (`GET /metrics` exposing request latency histograms, RAG hit/refusal counts, LLM fallback/circuit-breaker counters, token consumption, and RQ job queue length).
- **Environment Configuration:**
  - Strict `.env.example` files in `backend/`, `ai-tutor-service/`, and `frontend/` with zero real secrets and startup validation failing fast on insecure default secrets in `NODE_ENV=production` / `APP_ENV=production`.

#### 8. Per-User AI Usage Limits, Token Budgets, Cost Tracking & Fallback Policies
- **Rate Limits & Daily Budgets (Backed by Redis + PostgreSQL `user_ai_usage_daily` & `ai_usage_ledger`):**
  - Burst limits: `20` tutor turns/minute, `5` PDF uploads/hour per authenticated `student_id`.
  - Daily quotas (env-configurable): `DAILY_TOKEN_BUDGET_PER_USER` (e.g., `120,000` tokens/day), `DAILY_REQUEST_LIMIT_PER_USER` (e.g., `100` turns/day), `DAILY_VOICE_SECONDS_LIMIT` (e.g., `1,800s`/day), `MAX_COST_USD_PER_USER_DAY`.
  - Soft warning attached at `>= 80%` utilization; hard HTTP `429` (`usage_quota_exceeded`) with reset timestamp at `100%`.
- **Context Prompt Token Budgeting:**
  - Teaching Planner strictly caps assembled prompt sections before calling any LLM: System Rules (`<= 500` tok) + Retrieved RAG Chunks (`<= 2,200` tok) + Recalled Student Memory (`<= 600` tok) + Conversation History (`<= 1,800` tok, older turns auto-summarized).
- **Cost Tracking:**
  - Model pricing lookup table (`app/llm/pricing.py`) calculates per-turn `estimated_cost_usd` from actual provider token usage (`prompt_tokens`, `completion_tokens`) and persists every call to `ai_usage_ledger` (never guessing hidden charges).
- **Provider Fallback & Circuit Breaker Policy:**
  - Ordered provider chain configured by `AI_TUTOR_PROVIDER_ORDER` (e.g., `gemini,openai,openai_compatible,offline_socratic_fallback`).
  - Per-provider Redis circuit breaker: `3` consecutive failures (timeout `15s`, HTTP `429`, `5xx`, or schema validation failure after 1 retry) opens the circuit for `60s`, routing traffic directly to the next healthy provider.
  - If all external LLMs are unavailable or unconfigured, the planner returns an honest service-status notice + structured offline curriculum hint/diagnostic fallback (`provider = "offline_fallback"`)—never pretending a live LLM succeeded.

---

## G. Exact Files to Be Created and Modified

### Existing Files to Modify (Strictly Minimal & Additive)
| File | Planned Change | Impact on Existing Features |
| :--- | :--- | :--- |
| `frontend/package.json` | Add `@xyflow/react`, `plotly.js-dist-min`, `react-plotly.js`, `katex`, `zod` | Zero impact on existing bundles (lazy-loaded route) |
| `frontend/src/App.jsx` | Add `React.lazy` import + `<Route path="/educoassist/ai-tutor" element={<PremiumRoute><AiTutorCompanion /></PremiumRoute>} />` | Zero impact on existing routes |
| `frontend/src/pages/EducoAssist.jsx` | Add 5th `.feature-card.holo-card` ("AI Tutor Companion") inside `.feature-grid` | Existing 4 EducoAssist cards untouched |
| `frontend/src/services/api.js` | Append `aiTutor*` API helpers | Additive exports only |
| `backend/package.json` | Add `express-rate-limit` | Isolated to `/api/ai-tutor/*` |
| `backend/src/app.js` | Mount `app.use('/api/ai-tutor', aiTutorRoutes)` | Existing routes & middleware untouched |
| `backend/.env.example` | Document `AI_TUTOR_SERVICE_URL`, `AI_TUTOR_INTERNAL_SECRET`, `AI_TUTOR_RATE_LIMIT_*` | Config documentation only |
| `docker-compose.yml` | Add `postgres` (`pgvector/pgvector:pg16`), `redis` (`redis:7-alpine` w/ AOF+RDB), `ai-tutor-service`, `ai-tutor-worker`, `ai-tutor-voice-worker`, `postgres-backup` | Existing `frontend` & `backend` services preserved |

### New Files to Create
- **Frontend (`frontend/src/`):** `pages/AiTutorCompanion.jsx`, `styles/ai-tutor.css`, `components/aiTutor/{SessionSidebar,ConversationPanel,TeachingStepPanel,VoiceController,LearningMemoryPanel}.jsx`, `components/aiTutor/visualizations/{schema.js,VisualizationEngine.jsx,DsaVisualizer.jsx,CodeTraceVisualizer.jsx,MathPlotVisualizer.jsx,NetworkFlowVisualizer.jsx}`
- **Node Gateway (`backend/src/`):** `routes/aiTutor.routes.js`, `controllers/aiTutor.controller.js`, `services/aiTutor.service.js`, `tests/aiTutorGateway.test.js`
- **Python Service (`ai-tutor-service/`):**
  - `requirements.txt`, `requirements-experiments.txt`, `Dockerfile`, `.env.example`, `ops/backup_postgres.sh`, `ops/restore_postgres.sh`
  - `migrations/001_init_ai_tutor.sql`, `migrations/001_rollback.sql`
  - `app/{main.py,config.py,security.py,logging_metrics.py}`, `app/db/{postgres.py,redis_client.py}`, `app/schemas/{tutor.py,visualization.py,ml.py,memory.py}`, `app/llm/{adapter.py,planner.py,safety.py,pricing.py,budget.py}`, `app/rag/{ingestion.py,chunking.py,embeddings.py,retriever.py,knowledge_graph.py,reindex.py,seed_shared_kb.py}`, `app/memory/{service.py,events.py,adaptive.py}`, `app/ml/{inference.py}`, `app/visualizations/{builder.py,manim_templates.py}`, `app/voice/{adapter.py,livekit_worker.py}`, `app/workers/tasks.py`, `app/evaluation/{eval_rag.py,eval_tutor.py}`
  - `ml/{prepare_datasets.py,train_classifier.py,train_knowledge_tracing.py,train_ranker.py,evaluate_models.py}`, `ml/experiments/{train_transformer_classifier.py,train_dkt_pytorch.py,lora_finetune_guide.py}`, `ml/data/`, `ml/artifacts/`
  - `tests/{test_isolation.py,test_embedding_validation.py,test_memory_controls.py,test_rag.py,test_ml.py,test_visualization_schema.py,test_budget_fallback.py,test_tutor_api.py,test_voice_barge_in.py}`
- **Root Documentation:** `AI_TUTOR_ARCHITECTURE.md`, `AI_TUTOR_MODEL_TRAINING.md`, `AI_TUTOR_API_DOCUMENTATION.md`

---

## H. Database Schema Summary (PostgreSQL + `pgvector` Only)

Existing MongoDB (`users`, `roadmaps`) and `backend/data/db.json` are **not modified**. The 14 PostgreSQL tables in `001_init_ai_tutor.sql` cleanly isolate shared academic assets from per-student private records:
1. `rag_system_config` (active embedding model name & dimension lock)
2. `documents` (`scope`: `'shared' | 'private'`, `owner_id`)
3. `document_chunks` (`scope`, `owner_id`, `tsv` FTS column, `embedding VECTOR(${EMBEDDING_DIMENSION})`)
4. `tutor_sessions` (`student_id`, subject, language, difficulty)
5. `tutor_turns` (`session_id`, `student_id`, role, structured steps, `visualization_spec`, `citations`)
6. `learning_events` (structured pedagogical telemetry feeding BKT/XGBoost & memory extraction)
7. `student_memory_settings` (`student_id` PK, `memory_enabled`, `updated_at`)
8. `student_memory_items` (`student_id`, `memory_type`, `status`, `concept_id`, `summary`, `embedding VECTOR(${EMBEDDING_DIMENSION})`)
9. `concept_nodes` & `concept_edges` (`PREREQUISITE_OF`, `RELATED_TO`, `PART_OF`, `APPLIED_IN`)
10. `student_concept_mastery` (`bkt_mastery`, `xgb_mastery`, `active_model`, `attempts`, `hints_used`, `next_review_at`)
11. `student_interactions` (`student_id`, `concept_id`, `question_id`, `is_correct`, `time_spent_sec`, `hints_used`, `is_synthetic`)
12. `model_versions` & `evaluation_runs` (dataset hashes, metrics, promotion gate flags)
13. `user_ai_usage_daily` & `ai_usage_ledger` (token budgets, cost tracking, rate-limit audit)
14. `feedback_records` (student helpfulness ratings per turn/visualization)

---

## I. Identified Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| **Embedding dimension mismatch corrupts pgvector queries** | Startup preflight validator checks `SentenceTransformer` output dim vs `EMBEDDING_DIMENSION` vs `pg_attribute` `vector(N)` and fails fast; reversible `reindex.py` CLI handles safe re-embedding. |
| **Cross-student private memory / document leakage** | `student_id` comes solely from Node JWT (`req.auth.userId`); every private table query enforces `owner_id = :student_id` or `student_id = :student_id`; automated negative tests verify isolation. |
| **Premature ML model claims / data leakage in Knowledge Tracing** | BKT serves Day-1 baseline; XGBoost & DKT remain gated until real student interaction counts & `GroupShuffleSplit` validation thresholds pass. Synthetic test fixtures tagged `is_synthetic=true`. |
| **Arbitrary code execution in LLM visualizations** | Zero `eval`/`new Function`/`exec`. Strict Pydantic (backend) + Zod (frontend) schemas; safe fallback cards on validation failure; optional Manim uses static parameterized templates only. |
| **Prompt injection in uploaded student PDFs** | Retrieved chunks wrapped in `<retrieved_context data-untrusted="true">` tags; planner ignores embedded imperatives and enforces citation checks. |
| **Runaway LLM costs or provider outages** | Redis burst rate limits + per-user daily token/cost budgets + context token caps + Redis circuit breakers with ordered failover across providers. |
| **Regression in existing EducoAssist (EducoBot, Planner, Voice, Alex)** | Zero edits to existing sub-module components, routes, or `agent/agent.py`; regression verification executed at every phase. |

---

## J. Phased Development Plan & Acceptance Criteria

| Phase | Scope | Mandatory Acceptance Criteria (Must Pass Before Next Phase) |
| :--- | :--- | :--- |
| **Phase 1: Audit & Plan** *(Current)* | Inspect repo, revise `AI_TUTOR_IMPLEMENTATION_PLAN.md` | Plan covers all 8 revisions + structured events; zero existing files changed; user approval received |
| **Phase 2: Sub-Module Foundation** | `EducoAssist.jsx` 5th card -> `/educoassist/ai-tutor`, lazy route in `App.jsx`, Node `/api/ai-tutor/*` gateway (`requireAuth`, rate limit, token budgeter, circuit breaker), FastAPI skeleton, `learning_events` schema, basic Socratic chat (EN/HI/Hinglish) | Existing EducoBot/Planner/VoiceChat/Alex pass manual & build checks; JWT required (`401` without token); `/api/ai-tutor/chat` emits structured `learning_events`, tracks tokens in `ai_usage_ledger`, returns valid Pydantic Socratic JSON; rate-limit & quota `429` test passes |
| **Phase 3: Academic RAG Engine** | Postgres+pgvector + Redis AOF/RDB + RQ worker, configurable `EMBEDDING_DIMENSION` + startup validator, PDF+OCR ingestion, hybrid vector+FTS + Cross-Encoder reranking, citations & refusal | Preflight catches intentional dim mismatch in test; async RQ job indexes PDF & OCR scan; `eval_rag.py` outputs Recall@5, MRR, nDCG@5; insufficient evidence returns `refuse_insufficient_evidence`; Student A gets 0 chunks from Student B |
| **Phase 4: Memory, Events & Knowledge Graph** | `student_memory_items`, `student_memory_settings` (view/edit/delete/disable), semantic linking to prior doubts, `concept_nodes`/`concept_edges`, `LearningMemoryPanel.jsx` | Toggle `memory_enabled=false` stops reading/writing memory; Edit/Delete updates DB & vector index immediately; follow-up ("square root via Binary Search") retrieves prior Binary Search doubt + prerequisites |
| **Phase 5: ML Training & Knowledge Tracing** | `ml/` dataset prep w/ quality checks & provenance docs, Sklearn Classifier (`LogReg` vs `LinearSVC`), BKT Day-1 baseline + gated XGBoost/DKT scripts, ZPD + gated Ranker, inference API | Quality checks pass & reject duplicate/corrupt rows; Classifier training saves `.joblib` + confusion matrix + F1 report; BKT active by default while XGBoost/DKT stay gated until sample thresholds met |
| **Phase 6: Safe Visualization Engine** | Strict Pydantic + Zod schemas (`dsa_array_pointers`, `dsa_tree_graph`, `dsa_dp_table`, `code_execution_trace`, `math_plot`, `network_diagram`, `concept_graph`, `fallback_concept_cards`), synchronized step controls, optional parameterized Manim templates | Invalid/unsafe specs rejected by Pydantic/Zod tests & gracefully fall back; Play/Pause/Next/Prev/Speed sync highlighted steps with tutor explanation across DSA, Code, Math & Networks |
| **Phase 7: Primary LiveKit Voice & Barge-In** | `/api/ai-tutor/voice/token` (`ai-tutor-*` rooms), Python `livekit_worker.py` (STT -> Planner -> TTS + DataPackets), VAD barge-in cancellation, `VoiceController.jsx` + Web Speech/SSE fallback | LiveKit `ai-tutor-*` room isolation verified (Professor Alex untouched); barge-in stops TTS playback & cancels active generation while logging `voice_barge_in` event; browser fallback works with zero external voice keys |
| **Phase 8: Adaptive Learning & Recommendations** | Wire BKT mastery updates, weak-topic detection, prerequisite backtracking, spaced-repetition intervals, and ranked next-question recommendations into `AiTutorCompanion.jsx` | Repeated mistakes on a topic update `student_concept_mastery`, surface prerequisite concepts, and adjust recommended question difficulty |
| **Phase 9: Verification, Hardening & Docs** | Full `pytest` + Node gateway tests + frontend production build + existing EducoLink regression checks; Postgres backup/restore scripts, Prometheus `/metrics`, health probes, `.env.example`, and final docs (`AI_TUTOR_ARCHITECTURE.md`, `AI_TUTOR_MODEL_TRAINING.md`, `AI_TUTOR_API_DOCUMENTATION.md`) | 100% unit/integration/isolation tests pass; backup/restore script verified; `npm --prefix frontend run build` & `npm --prefix backend run check` succeed with zero regressions |
