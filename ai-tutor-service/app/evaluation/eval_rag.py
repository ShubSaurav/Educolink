"""
Automated Multilingual RAG Retrieval Evaluation Script.
Computes Recall@5, Mean Reciprocal Rank (MRR), and nDCG@5 over English, Hindi, and Hinglish queries.
"""
import math
import uuid
from typing import Dict, List
from ..db.postgres import DatabaseManager, get_db, utc_now_iso
from ..rag.retriever import HybridRAGRetriever
from ..rag.seed_shared_kb import seed_shared_knowledge_base

BENCHMARK_QUERIES = [
    {"query": "How does binary search reduce search space in O(log n)?", "expected_title": "Binary Search & Search Space Reduction", "lang": "english"},
    {"query": "binary search se square root kaise nikale monotonicity ke saath", "expected_title": "Binary Search & Search Space Reduction", "lang": "hinglish"},
    {"query": "What happens to stack frames during recursion base case missing?", "expected_title": "Recursion & Call Stack Mechanics", "lang": "english"},
    {"query": "dynamic programming memoization vs tabulation knapsack", "expected_title": "Dynamic Programming Foundations", "lang": "english"},
    {"query": "BFS shortest path queue unweighted graph kaise kaam karta hai", "expected_title": "Graph Traversal: BFS and DFS", "lang": "hinglish"},
    {"query": "BCNF vs 3NF database normalization transitive dependency", "expected_title": "DBMS Normalization & Keys", "lang": "english"},
    {"query": "deadlock ke char coffman conditions kya hote hain", "expected_title": "Operating Systems: Deadlocks & Scheduling", "lang": "hinglish"},
    {"query": "Explain TCP SYN SYN-ACK ACK three way handshake", "expected_title": "Computer Networks: TCP 3-Way Handshake & OSI", "lang": "english"},
    {"query": "derivative tangent slope formula f(x) = x^2 at x=2", "expected_title": "Calculus: Derivatives & Tangent Slope", "lang": "english"},
]


def evaluate_rag(db: DatabaseManager | None = None, student_id: str = "eval_benchmark_user") -> Dict:
    db = db or get_db()
    seed_shared_knowledge_base(db=db)
    retriever = HybridRAGRetriever(db=db)

    hits_at_5 = 0
    mrr_sum = 0.0
    ndcg_sum = 0.0
    per_lang: Dict[str, List[float]] = {"english": [], "hinglish": []}
    details = []

    for item in BENCHMARK_QUERIES:
        res = retriever.retrieve(query=item["query"], student_id=student_id, top_k=5)
        titles = [c["document_title"] for c in res["chunks"]]
        rank = None
        for idx, t in enumerate(titles, start=1):
            if t == item["expected_title"]:
                rank = idx
                break

        recall = 1.0 if rank is not None else 0.0
        rr = 1.0 / rank if rank is not None else 0.0
        ndcg = 1.0 / math.log2(rank + 1) if rank is not None else 0.0

        hits_at_5 += recall
        mrr_sum += rr
        ndcg_sum += ndcg
        per_lang.setdefault(item["lang"], []).append(recall)
        details.append({"query": item["query"], "lang": item["lang"], "rank": rank, "top1": titles[0] if titles else None})

    n = len(BENCHMARK_QUERIES)
    metrics = {
        "total_queries": n,
        "recall_at_5": round(hits_at_5 / n, 4),
        "mrr": round(mrr_sum / n, 4),
        "ndcg_at_5": round(ndcg_sum / n, 4),
        "by_language_recall_at_5": {k: round(sum(v) / max(1, len(v)), 4) for k, v in per_lang.items()},
        "details": details,
    }

    db.execute(
        "INSERT INTO evaluation_runs (id, eval_type, metrics_json, notes, created_at) VALUES (%s, 'rag', %s, %s, %s)",
        (str(uuid.uuid4()), __import__("json").dumps(metrics), "Hybrid vector+lexical+rerank evaluation", utc_now_iso()),
    )
    return metrics


if __name__ == "__main__":
    import json
    print(json.dumps(evaluate_rag(), indent=2))
