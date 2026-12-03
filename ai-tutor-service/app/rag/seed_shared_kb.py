"""Seeds curated shared academic study notes across core engineering & CS subjects."""
from typing import List, Tuple
from ..db.postgres import DatabaseManager, get_db
from .embeddings import EmbeddingService, get_embedding_service
from .ingestion import create_document_record, process_document_ingestion

SHARED_ACADEMIC_DOCS: List[Tuple[str, str, str]] = [
    (
        "Binary Search & Search Space Reduction",
        "DSA",
        """Binary Search Fundamental Guide
Binary search locates a target in a sorted array in O(log n) time by repeatedly halving the search interval.
At each step, compute mid = low + (high - low) // 2 to avoid integer overflow.
If arr[mid] == target, return mid. If arr[mid] < target, discard the left half by setting low = mid + 1. Otherwise set high = mid - 1.

Binary Search on Answer
Binary search is not restricted to arrays! Whenever an answer space [L, R] is monotonic (e.g., finding integer square root of N, or minimum ship capacity), we test candidate mid with a feasibility check and reduce the search space by half.
For integer square root: check if mid * mid <= N; if true, store mid as candidate and search higher (low = mid + 1), else search lower (high = mid - 1).
""",
    ),
    (
        "Recursion & Call Stack Mechanics",
        "Programming",
        """Recursion & Stack Frames
Recursion solves a problem by breaking it into smaller self-similar subproblems until a base case terminates the calls.
Every active recursive call allocates a stack frame on the Call Stack storing local variables, parameters, and the return address.
Forgetting a valid base case or failing to shrink the input triggers StackOverflowError.
Time complexity can be analyzed via recurrence relations like T(n) = T(n-1) + O(1) -> O(n).
""",
    ),
    (
        "Dynamic Programming Foundations",
        "DSA",
        """Dynamic Programming (DP)
Dynamic programming applies when a problem exhibits two properties: Optimal Substructure and Overlapping Subproblems.
Top-down Memoization caches recursive results in a lookup table; Bottom-up Tabulation fills a DP array iteratively from base states.
Example 0/1 Knapsack recurrence: dp[i][w] = max(dp[i-1][w], val[i] + dp[i-1][w - wt[i]]).
""",
    ),
    (
        "Graph Traversal: BFS and DFS",
        "DSA",
        """Graph Traversals
Breadth-First Search (BFS) explores neighbors level-by-level using a FIFO Queue and finds shortest paths in unweighted graphs in O(V + E) time.
Depth-First Search (DFS) explores as far as possible along each branch using a Stack or Recursion before backtracking, useful for cycle detection and topological sorting.
""",
    ),
    (
        "DBMS Normalization & Keys",
        "DBMS",
        """Database Normalization
Normalization reduces update, insertion, and deletion anomalies by decomposing relations safely.
1NF requires atomic column values. 2NF removes partial dependencies on a composite primary key.
3NF eliminates transitive dependencies (non-key -> non-key). BCNF enforces that every non-trivial functional dependency X -> Y has a superkey X.
""",
    ),
    (
        "Operating Systems: Deadlocks & Scheduling",
        "OS",
        """Deadlocks & CPU Scheduling
A deadlock occurs when four Coffman conditions hold simultaneously: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.
Banker's Algorithm checks for a safe sequence before granting resources. CPU schedulers like Round Robin use a time quantum to guarantee fair time-sharing across ready processes.
""",
    ),
    (
        "Computer Networks: TCP 3-Way Handshake & OSI",
        "Computer Networks",
        """TCP Connection Establishment
TCP establishes reliable full-duplex connections over the Transport Layer using a 3-way handshake:
1. Client sends SYN with initial sequence number x (client enters SYN_SENT).
2. Server responds with SYN-ACK acknowledging x+1 and sending its own sequence y (server enters SYN_RCVD).
3. Client sends ACK acknowledging y+1; both enter ESTABLISHED state.
""",
    ),
    (
        "Calculus: Derivatives & Tangent Slope",
        "Mathematics",
        """Derivatives & Rates of Change
The derivative f'(x) = lim(h->0) (f(x+h) - f(x)) / h measures the instantaneous rate of change and gives the slope of the tangent line at (x, f(x)).
Power Rule: d/dx(x^n) = n * x^(n-1). For f(x) = x^2, f'(x) = 2x, so at x = 2 the tangent slope is 4.
""",
    ),
]


def seed_shared_knowledge_base(
    db: Optional[DatabaseManager] = None,
    embedder: Optional[EmbeddingService] = None,
) -> int:
    db = db or get_db()
    embedder = embedder or get_embedding_service()
    seeded = 0

    for title, subject, body in SHARED_ACADEMIC_DOCS:
        existing = db.fetchone(
            "SELECT id FROM documents WHERE scope = 'shared' AND title = %s",
            (title,),
        )
        if existing:
            continue
        raw = body.strip().encode("utf-8")
        doc = create_document_record(
            scope="shared",
            owner_id=None,
            title=title,
            subject=subject,
            filename=f"{title.lower().replace(' ', '_')}.md",
            content=raw,
            mime_type="text/plain",
            source_url="educolink://curated-kb",
            db=db,
        )
        process_document_ingestion(
            doc_id=doc["id"],
            content=raw,
            mime_type="text/plain",
            subject=subject,
            scope="shared",
            owner_id=None,
            db=db,
            embedder=embedder,
        )
        seeded += 1
    return seeded
