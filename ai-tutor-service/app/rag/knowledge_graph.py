import uuid
from typing import Any, Dict, List, Optional, Tuple
from ..db.postgres import DatabaseManager, get_db, utc_now_iso

INITIAL_CONCEPTS: List[Tuple[str, str, str, int, str]] = [
    ("arrays", "Arrays & Indexing", "DSA", 1, "Contiguous memory linear data structure with O(1) index access."),
    ("sorted-arrays", "Sorted Arrays", "DSA", 1, "Monotonically ordered arrays enabling divide-and-conquer search."),
    ("time-complexity", "Time & Space Complexity (Big-O)", "DSA", 2, "Asymptotic analysis of algorithm runtime and memory growth."),
    ("search-space-reduction", "Search Space Reduction", "DSA", 2, "Discarding half or large portions of invalid candidates at every step."),
    ("binary-search", "Binary Search", "DSA", 2, "O(log N) search algorithm on sorted data using low, mid, and high pointers."),
    ("binary-search-on-answer", "Binary Search on Answer", "DSA", 3, "Applying binary search over a monotonic answer space (e.g., sqrt, allocation)."),
    ("recursion", "Recursion", "Programming", 2, "Functions solving problems by calling smaller instances down to a base case."),
    ("call-stack", "Call Stack & Stack Frames", "Programming", 2, "LIFO runtime stack tracking active function parameters and return addresses."),
    ("dynamic-programming", "Dynamic Programming (DP)", "DSA", 4, "Optimizing overlapping subproblems via memoization or tabulation."),
    ("graph-traversal", "Graph BFS & DFS", "DSA", 3, "Exploring vertices level-by-level with a Queue (BFS) or depth-first with Stack/Recursion (DFS)."),
    ("oop-polymorphism", "OOP Inheritance & Polymorphism", "OOP", 2, "Code reuse and runtime method dispatch across class hierarchies."),
    ("sql-normalization", "DBMS Normalization & Keys", "DBMS", 2, "1NF, 2NF, 3NF, BCNF decomposition removing redundancy and anomalies."),
    ("os-deadlock", "OS Deadlocks & Scheduling", "OS", 3, "Coffman conditions, Banker's algorithm, and CPU scheduling queues."),
    ("tcp-handshake", "TCP 3-Way Handshake & OSI Model", "Computer Networks", 2, "Reliable connection setup via SYN, SYN-ACK, ACK across transport layers."),
    ("derivatives", "Derivatives & Tangent Slope", "Mathematics", 2, "Instantaneous rate of change f'(x) and geometric tangent lines."),
]

INITIAL_EDGES: List[Tuple[str, str, str]] = [
    ("arrays", "sorted-arrays", "PREREQUISITE_OF"),
    ("sorted-arrays", "binary-search", "PREREQUISITE_OF"),
    ("search-space-reduction", "binary-search", "PART_OF"),
    ("time-complexity", "binary-search", "RELATED_TO"),
    ("binary-search", "binary-search-on-answer", "PREREQUISITE_OF"),
    ("search-space-reduction", "binary-search-on-answer", "APPLIED_IN"),
    ("call-stack", "recursion", "PREREQUISITE_OF"),
    ("recursion", "dynamic-programming", "PREREQUISITE_OF"),
    ("arrays", "graph-traversal", "PREREQUISITE_OF"),
    ("recursion", "graph-traversal", "RELATED_TO"),
]


def seed_concept_graph(db: Optional[DatabaseManager] = None) -> int:
    db = db or get_db()
    now = utc_now_iso()
    slug_to_id: Dict[str, str] = {}

    for slug, name, subject, diff, desc in INITIAL_CONCEPTS:
        existing = db.fetchone("SELECT id FROM concept_nodes WHERE slug = %s", (slug,))
        if existing:
            slug_to_id[slug] = existing["id"]
        else:
            cid = str(uuid.uuid4())
            db.execute(
                """
                INSERT INTO concept_nodes (id, slug, name, subject, difficulty_level, description, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (cid, slug, name, subject, diff, desc, now),
            )
            slug_to_id[slug] = cid

    inserted_edges = 0
    for src_slug, tgt_slug, rel in INITIAL_EDGES:
        src_id = slug_to_id.get(src_slug)
        tgt_id = slug_to_id.get(tgt_slug)
        if not src_id or not tgt_id:
            continue
        existing_edge = db.fetchone(
            """
            SELECT id FROM concept_edges
            WHERE source_concept_id = %s AND target_concept_id = %s AND relationship_type = %s
            """,
            (src_id, tgt_id, rel),
        )
        if not existing_edge:
            db.execute(
                """
                INSERT INTO concept_edges (id, source_concept_id, target_concept_id, relationship_type, weight)
                VALUES (%s, %s, %s, %s, 1.0)
                """,
                (str(uuid.uuid4()), src_id, tgt_id, rel),
            )
            inserted_edges += 1
    return len(slug_to_id)


def match_concept_from_text(text: str, subject: Optional[str] = None, db: Optional[DatabaseManager] = None) -> Optional[Dict[str, Any]]:
    db = db or get_db()
    lower = str(text or "").lower()
    keyword_map = [
        ("binary-search-on-answer", ["square root", "sqrt", "binary search on answer", "allocate", "monotonic answer"]),
        ("binary-search", ["binary search", "sorted array", "mid =", "low", "high"]),
        ("dynamic-programming", ["dynamic programming", "dp", "knapsack", "memoization", "tabulation"]),
        ("graph-traversal", ["bfs", "dfs", "breadth first", "depth first", "graph traversal"]),
        ("call-stack", ["call stack", "stack frame", "stack overflow"]),
        ("recursion", ["recursion", "recursive", "base case", "factorial", "fibonacci"]),
        ("time-complexity", ["time complexity", "big o", "o(log n)", "o(n)"]),
        ("oop-polymorphism", ["polymorphism", "inheritance", "virtual", "encapsulation", "oop"]),
        ("sql-normalization", ["normalization", "3nf", "bcnf", "primary key", "foreign key", "sql join", "dbms"]),
        ("os-deadlock", ["deadlock", "semaphore", "mutex", "round robin", "paging", "operating system"]),
        ("tcp-handshake", ["tcp", "three way handshake", "syn-ack", "osi model", "http", "packet"]),
        ("derivatives", ["derivative", "differentiation", "tangent", "slope", "calculus", "f'(x)"]),
        ("arrays", ["array", "two pointer", "sliding window", "subarray"]),
    ]
    for slug, keywords in keyword_map:
        if any(kw in lower for kw in keywords):
            node = db.fetchone("SELECT * FROM concept_nodes WHERE slug = %s", (slug,))
            if node:
                return node

    if subject and subject.lower() != "general":
        node = db.fetchone("SELECT * FROM concept_nodes WHERE lower(subject) = lower(%s) LIMIT 1", (subject,))
        if node:
            return node
    return db.fetchone("SELECT * FROM concept_nodes LIMIT 1")


def get_concept_neighborhood(concept_id: str, db: Optional[DatabaseManager] = None) -> Dict[str, Any]:
    db = db or get_db()
    node = db.fetchone("SELECT * FROM concept_nodes WHERE id = %s", (concept_id,))
    if not node:
        return {"concept": None, "prerequisites": [], "related": [], "next_topics": []}

    prereqs = db.fetchall(
        """
        SELECT n.*, e.relationship_type
        FROM concept_edges e
        JOIN concept_nodes n ON n.id = e.source_concept_id
        WHERE e.target_concept_id = %s AND e.relationship_type IN ('PREREQUISITE_OF', 'PART_OF')
        """,
        (concept_id,),
    )
    next_topics = db.fetchall(
        """
        SELECT n.*, e.relationship_type
        FROM concept_edges e
        JOIN concept_nodes n ON n.id = e.target_concept_id
        WHERE e.source_concept_id = %s
        """,
        (concept_id,),
    )
    related = db.fetchall(
        """
        SELECT n.*, e.relationship_type
        FROM concept_edges e
        JOIN concept_nodes n ON (n.id = e.source_concept_id OR n.id = e.target_concept_id)
        WHERE (e.source_concept_id = %s OR e.target_concept_id = %s)
          AND n.id != %s AND e.relationship_type = 'RELATED_TO'
        """,
        (concept_id, concept_id, concept_id),
    )
    return {
        "concept": node,
        "prerequisites": prereqs,
        "related": related,
        "next_topics": next_topics,
    }


def get_full_concept_graph(student_id: str, db: Optional[DatabaseManager] = None) -> Dict[str, Any]:
    db = db or get_db()
    nodes = db.fetchall("SELECT * FROM concept_nodes ORDER BY subject, difficulty_level")
    edges = db.fetchall("SELECT * FROM concept_edges")
    mastery_rows = db.fetchall("SELECT * FROM student_concept_mastery WHERE student_id = %s", (student_id,))
    mastery_by_id = {m["concept_id"]: m for m in mastery_rows}

    enriched_nodes = []
    for n in nodes:
        m = mastery_by_id.get(n["id"])
        p = float(m["bkt_mastery"]) if m else 0.25
        status = "mastered" if p >= 0.78 else ("weak" if m and p < 0.45 and int(m["attempts"]) >= 2 else "learning")
        enriched_nodes.append({
            **n,
            "mastery_pct": round(p * 100),
            "status": status,
            "attempts": int(m["attempts"]) if m else 0,
        })

    return {"nodes": enriched_nodes, "edges": edges}
