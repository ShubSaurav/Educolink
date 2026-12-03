import json
import re
from typing import Any, Dict, List, Optional
import numpy as np
from ..config import Settings, get_settings
from ..db.postgres import DatabaseManager, get_db
from .embeddings import EmbeddingService, get_embedding_service

TOKEN_RE = re.compile(r"[a-zA-Z0-9_\u0900-\u097F]+")


class HybridRAGRetriever:
    """
    Hybrid dense vector + lexical keyword retrieval with Reciprocal Rank Fusion (RRF)
    and Cross-Encoder reranking.
    Strictly enforces access isolation: students only access scope='shared' or their own owner_id.
    """

    def __init__(
        self,
        db: Optional[DatabaseManager] = None,
        embedder: Optional[EmbeddingService] = None,
        settings: Optional[Settings] = None,
    ) -> None:
        self.db = db or get_db()
        self.settings = settings or get_settings()
        self.embedder = embedder or get_embedding_service(self.settings)

    def retrieve(
        self,
        query: str,
        student_id: str,
        subject: Optional[str] = None,
        top_k: int = 5,
        candidate_k: int = 20,
    ) -> Dict[str, Any]:
        if not student_id or not str(student_id).strip():
            raise ValueError("student_id is strictly required for isolated retrieval")

        q_emb = self.embedder.embed_query(query)
        subject_filter = subject if subject and subject.lower() not in {"general", "all", ""} else None

        if self.db.backend_type == "postgres_pgvector":
            candidates = self._retrieve_postgres(query, q_emb, student_id, subject_filter, candidate_k)
        else:
            candidates = self._retrieve_sqlite(query, q_emb, student_id, subject_filter, candidate_k)

        if not candidates:
            return {"chunks": [], "max_score": 0.0, "insufficient_evidence": True}

        rerank_scores = self.embedder.rerank(query, [c["content"] for c in candidates])
        for cand, r_score in zip(candidates, rerank_scores):
            cand["relevance_score"] = round(float(r_score), 4)

        candidates.sort(key=lambda x: (x["relevance_score"], x.get("rrf_norm", 0.0)), reverse=True)
        top_chunks = candidates[:top_k]
        max_score = max((c["relevance_score"] for c in top_chunks), default=0.0)
        insufficient = max_score < float(self.settings.rag_min_evidence_score)

        return {
            "chunks": top_chunks,
            "max_score": round(max_score, 4),
            "insufficient_evidence": insufficient,
        }

    def _retrieve_postgres(
        self,
        query: str,
        q_emb: List[float],
        student_id: str,
        subject: Optional[str],
        candidate_k: int,
    ) -> List[Dict[str, Any]]:
        vec_literal = "[" + ",".join(f"{x:.6f}" for x in q_emb) + "]"
        subj_clause = "AND c.subject = %s" if subject else ""
        params_vec: list[Any] = [vec_literal, student_id]
        if subject:
            params_vec.append(subject)
        params_vec.append(candidate_k)

        vec_rows = self.db.fetchall(
            f"""
            SELECT c.id, c.document_id, d.title AS document_title, c.page_number,
                   c.section_heading, c.scope, c.owner_id, c.subject, c.content,
                   1.0 - (c.embedding <=> %s::vector) AS vec_score
            FROM document_chunks c
            JOIN documents d ON d.id = c.document_id
            WHERE (c.scope = 'shared' OR c.owner_id = %s)
              AND d.ingestion_status = 'ready'
              {subj_clause}
            ORDER BY c.embedding <=> %s::vector ASC
            LIMIT %s
            """.replace("ORDER BY c.embedding <=> %s::vector", f"ORDER BY c.embedding <=> '{vec_literal}'::vector"),
            tuple(params_vec),
        )

        params_fts: list[Any] = [query, student_id]
        if subject:
            params_fts.append(subject)
        params_fts.append(query)
        params_fts.append(candidate_k)

        fts_rows = self.db.fetchall(
            f"""
            SELECT c.id, c.document_id, d.title AS document_title, c.page_number,
                   c.section_heading, c.scope, c.owner_id, c.subject, c.content,
                   ts_rank_cd(c.tsv, plainto_tsquery('simple', %s)) AS fts_score
            FROM document_chunks c
            JOIN documents d ON d.id = c.document_id
            WHERE (c.scope = 'shared' OR c.owner_id = %s)
              AND d.ingestion_status = 'ready'
              {subj_clause}
              AND c.tsv @@ plainto_tsquery('simple', %s)
            ORDER BY fts_score DESC
            LIMIT %s
            """,
            tuple(params_fts),
        )
        return self._rrf_fuse(vec_rows, fts_rows, candidate_k)

    def _retrieve_sqlite(
        self,
        query: str,
        q_emb: List[float],
        student_id: str,
        subject: Optional[str],
        candidate_k: int,
    ) -> List[Dict[str, Any]]:
        if subject:
            rows = self.db.fetchall(
                """
                SELECT c.id, c.document_id, d.title AS document_title, c.page_number,
                       c.section_heading, c.scope, c.owner_id, c.subject, c.content, c.embedding_json
                FROM document_chunks c
                JOIN documents d ON d.id = c.document_id
                WHERE (c.scope = 'shared' OR c.owner_id = ?)
                  AND d.ingestion_status = 'ready'
                  AND c.subject = ?
                """,
                (student_id, subject),
            )
        else:
            rows = self.db.fetchall(
                """
                SELECT c.id, c.document_id, d.title AS document_title, c.page_number,
                       c.section_heading, c.scope, c.owner_id, c.subject, c.content, c.embedding_json
                FROM document_chunks c
                JOIN documents d ON d.id = c.document_id
                WHERE (c.scope = 'shared' OR c.owner_id = ?)
                  AND d.ingestion_status = 'ready'
                """,
                (student_id,),
            )

        if not rows:
            return []

        q_vec = np.array(q_emb, dtype=np.float32)
        q_tokens = set(TOKEN_RE.findall(query.lower()))

        scored_vec: List[Dict[str, Any]] = []
        scored_lex: List[Dict[str, Any]] = []

        for r in rows:
            emb = np.array(json.loads(r["embedding_json"]), dtype=np.float32)
            v_score = float(np.dot(q_vec, emb)) if len(emb) == len(q_vec) else 0.0
            c_tokens = set(TOKEN_RE.findall(f"{r['section_heading']} {r['content']}".lower()))
            l_score = len(q_tokens & c_tokens) / max(1, len(q_tokens))

            item = {k: v for k, v in r.items() if k != "embedding_json"}
            scored_vec.append({**item, "vec_score": v_score})
            if l_score > 0:
                scored_lex.append({**item, "fts_score": l_score})

        scored_vec.sort(key=lambda x: x["vec_score"], reverse=True)
        scored_lex.sort(key=lambda x: x["fts_score"], reverse=True)
        return self._rrf_fuse(scored_vec[:candidate_k], scored_lex[:candidate_k], candidate_k)

    def _rrf_fuse(self, vec_rows: List[Dict[str, Any]], fts_rows: List[Dict[str, Any]], limit: int, k: int = 60) -> List[Dict[str, Any]]:
        fused: Dict[str, Dict[str, Any]] = {}
        for rank, row in enumerate(vec_rows, start=1):
            cid = row["id"]
            fused[cid] = {**row, "rrf": 1.0 / (k + rank)}
        for rank, row in enumerate(fts_rows, start=1):
            cid = row["id"]
            if cid in fused:
                fused[cid]["rrf"] += 1.0 / (k + rank)
            else:
                fused[cid] = {**row, "rrf": 1.0 / (k + rank)}

        items = sorted(fused.values(), key=lambda x: x["rrf"], reverse=True)[:limit]
        max_rrf = max((i["rrf"] for i in items), default=1.0)
        for item in items:
            item["rrf_norm"] = item["rrf"] / max(1e-9, max_rrf)
        return items
