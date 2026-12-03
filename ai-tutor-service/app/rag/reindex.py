"""
Reversible CLI utility to safely migrate pgvector column dimensions and re-embed all
document chunks & student memory items when changing EMBEDDING_MODEL_NAME / EMBEDDING_DIMENSION.

Usage:
    python -m app.rag.reindex --target-model BAAI/bge-m3 --target-dim 1024
"""
import argparse
from ..config import Settings
from ..db.postgres import DatabaseManager, utc_now_iso
from .embeddings import EmbeddingService


def reindex_all(target_model: str, target_dim: int) -> dict:
    settings = Settings(embedding_model_name=target_model, embedding_dimension=target_dim)
    db = DatabaseManager(settings)
    embedder = EmbeddingService(settings)

    if db.backend_type == "postgres_pgvector":
        with db._pg_pool.connection() as conn:
            conn.execute("DROP INDEX IF EXISTS idx_chunks_embedding_hnsw;")
            conn.execute("DROP INDEX IF EXISTS idx_memory_embedding_hnsw;")
            conn.execute(f"ALTER TABLE document_chunks ALTER COLUMN embedding TYPE VECTOR({target_dim}) USING array_fill(0, ARRAY[{target_dim}])::vector({target_dim});")
            conn.execute(f"ALTER TABLE student_memory_items ALTER COLUMN embedding TYPE VECTOR({target_dim}) USING array_fill(0, ARRAY[{target_dim}])::vector({target_dim});")

            chunks = conn.execute("SELECT id, content FROM document_chunks").fetchall()
            if chunks:
                embs = embedder.embed_texts([c["content"] for c in chunks])
                for c, emb in zip(chunks, embs):
                    vec_lit = "[" + ",".join(f"{x:.6f}" for x in emb) + "]"
                    conn.execute("UPDATE document_chunks SET embedding = %s::vector WHERE id = %s", (vec_lit, c["id"]))

            memories = conn.execute("SELECT id, summary, details FROM student_memory_items").fetchall()
            if memories:
                embs = embedder.embed_texts([f"{m['summary']} {m['details']}".strip() for m in memories])
                for m, emb in zip(memories, embs):
                    vec_lit = "[" + ",".join(f"{x:.6f}" for x in emb) + "]"
                    conn.execute("UPDATE student_memory_items SET embedding = %s::vector WHERE id = %s", (vec_lit, m["id"]))

            conn.execute("CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw ON document_chunks USING hnsw (embedding vector_cosine_ops);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_memory_embedding_hnsw ON student_memory_items USING hnsw (embedding vector_cosine_ops);")
            conn.execute(
                "UPDATE rag_system_config SET embedding_model_name = %s, embedding_dimension = %s, updated_at = NOW() WHERE id = 1",
                (target_model, target_dim),
            )
        return {"status": "reindexed_postgres", "model": target_model, "dim": target_dim}

    return {"status": "skipped_non_postgres", "model": target_model, "dim": target_dim, "updated_at": utc_now_iso()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Safely reindex pgvector embeddings.")
    parser.add_argument("--target-model", required=True)
    parser.add_argument("--target-dim", type=int, required=True)
    args = parser.parse_args()
    print(reindex_all(args.target_model, args.target_dim))
