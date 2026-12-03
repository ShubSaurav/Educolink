# EducoLink AI Tutor — API & Gateway Documentation

All endpoints are exposed through the authenticated **Node.js Express Gateway** (`/api/ai-tutor/*`), which verifies the learner's JWT (`Authorization: Bearer <token>`), enforces per-user rate limits, and forwards a signed `X-Student-Id` + `X-Internal-Secret` to the isolated Python FastAPI microservice.

---

## 1. Health & Observability
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ai-tutor/health` | Public | Express gateway + upstream FastAPI `/health/ready` (`storage_backend`, `embedding_dimension`, `ml_classifiers_loaded`). |
| `GET` | `http://localhost:8001/metrics` | Internal | Prometheus counters & latency histograms (`ai_tutor_turns_total`, `ai_tutor_rag_refusal_count`, circuit breakers). |

## 2. Conversational Tutor & Sessions
| Method | Endpoint | Rate Limit | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ai-tutor/sessions` | Standard | Lists authenticated student's tutor sessions. |
| `POST` | `/api/ai-tutor/sessions` | Standard | Creates a session `{ title, subject, language }`. |
| `GET` | `/api/ai-tutor/sessions/:sessionId` | Standard | Fetches session metadata & ordered turns (returns `404` for other students). |
| `DELETE` | `/api/ai-tutor/sessions/:sessionId` | Standard | Deletes owned session. |
| `POST` | `/api/ai-tutor/chat` | `25/min` + Daily Token Quota | Executes Teaching Planner -> Classification, Hybrid RAG, Memory Recall, BKT Update, and Pydantic-validated Socratic response + `visualization_spec`. |
| `POST` | `/api/ai-tutor/chat/stream` | `25/min` + Daily Token Quota | Server-Sent Events (`event: meta`, `event: token`, `event: plan`, `event: done`). |
| `POST` | `/api/ai-tutor/events` | Standard | Logs structured `learning_events` (`step_advanced`, `hint_viewed`, `problem_solved`, `misconception_detected`, `voice_barge_in`) and updates BKT mastery. |
| `POST` | `/api/ai-tutor/feedback` | Standard | Stores student turn rating & comprehension feedback. |

## 3. Academic RAG Documents (Shared KB + Isolated Private Uploads)
| Method | Endpoint | Limit | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ai-tutor/documents` | Standard | Lists shared read-only academic docs + authenticated student's private uploads. |
| `POST` | `/api/ai-tutor/documents/upload` | `10/hr`, `15 MB` max | Multipart upload (`.pdf`, `.txt`, `.md`, `.csv`), magic-byte validated, ingested via RQ worker. |
| `DELETE` | `/api/ai-tutor/documents/:docId` | Standard | Deletes only `scope='private'` documents owned by the authenticated student (`404` on shared or other student docs). |

## 4. Personal Learning Memory Controls & Profile
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/ai-tutor/memory/settings` | Returns `{ memory_enabled }`. |
| `PATCH` | `/api/ai-tutor/memory/settings` | Enables or disables (`{ memory_enabled: false }`) personal memory reads/writes. |
| `GET` | `/api/ai-tutor/memory` | Lists student's private memory items (filterable by `memory_type`, `subject`). |
| `POST` | `/api/ai-tutor/memory` | Adds explicit memory item. |
| `PATCH` | `/api/ai-tutor/memory/:memoryId` | Edits summary/details/status (`active`/`resolved`/`archived`) and re-embeds automatically. |
| `DELETE` | `/api/ai-tutor/memory/:memoryId` | Deletes a single memory item. |
| `DELETE` | `/api/ai-tutor/memory` | Wipes all private memory items for the authenticated student. |
| `GET` | `/api/ai-tutor/profile` | Returns BKT mastery, weak areas, concept graph nodes/edges, ZPD recommendations, and daily token quota usage. |

## 5. ML, Visualization Validation & Voice
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/ai-tutor/ml/classify` | Classifies question `{ text }` into `intent`, `subject`, `confidence`. |
| `POST` | `/api/ai-tutor/ml/knowledge-predict` | Evaluates mastery & next-attempt correctness (`bkt_baseline` + gated status). |
| `POST` | `/api/ai-tutor/visualizations/validate` | Validates a JSON `visualization_spec` against Pydantic union schemas (`422` on invalid/unsafe input). |
| `GET` | `/api/ai-tutor/voice/status` | Reports `livekit_webrtc` vs `browser_fallback` capabilities. |
| `POST` | `/api/ai-tutor/voice/token` | Mints scoped LiveKit room token (`ai-tutor-<hash>-<session>`) separate from Professor Alex. |
| `POST` | `/api/ai-tutor/voice/interrupt` | Signals barge-in cancellation for active generation and logs `voice_barge_in`. |
