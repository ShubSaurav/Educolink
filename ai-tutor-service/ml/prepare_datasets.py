"""
Reproducible ML Dataset Preparation & Data Quality Validation Script.
Generates and validates:
  1. English + Hinglish Academic Question Classification corpus (curated_seed, >=1,200 rows)
  2. Student Knowledge Tracing benchmark logs (explicitly marked is_synthetic=True)
  3. Curated multi-difficulty Question Bank mapped to concept_nodes
"""
import hashlib
import json
import random
import re
from pathlib import Path
from typing import Dict, List, Tuple
import pandas as pd
from sklearn.model_selection import StratifiedShuffleSplit

ML_DIR = Path(__file__).resolve().parent
DATA_DIR = ML_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

PII_RE = re.compile(r"(\b[\w.%+-]+@[\w.-]+\.[a-zA-Z]{2,}\b|\b\d{10}\b)")

SUBJECT_TOPICS: Dict[str, List[Tuple[str, str]]] = {
    "DSA": [
        ("Binary Search", "binary-search"),
        ("Binary Search on Answer", "binary-search-on-answer"),
        ("Merge Sort", "sorted-arrays"),
        ("Quick Sort", "sorted-arrays"),
        ("0/1 Knapsack DP", "dynamic-programming"),
        ("Longest Common Subsequence", "dynamic-programming"),
        ("Graph BFS", "graph-traversal"),
        ("Graph DFS", "graph-traversal"),
        ("Two Pointers", "arrays"),
        ("Sliding Window", "arrays"),
    ],
    "Programming": [
        ("Recursion", "recursion"),
        ("Call Stack Frames", "call-stack"),
        ("Pointers and References", "call-stack"),
        ("Async Await", "recursion"),
        ("Python Decorators", "recursion"),
        ("Exception Handling", "call-stack"),
    ],
    "OOP": [
        ("Polymorphism", "oop-polymorphism"),
        ("Inheritance", "oop-polymorphism"),
        ("Encapsulation", "oop-polymorphism"),
        ("Abstract Classes and Interfaces", "oop-polymorphism"),
        ("Virtual Functions", "oop-polymorphism"),
    ],
    "DBMS": [
        ("BCNF Normalization", "sql-normalization"),
        ("3NF Decomposition", "sql-normalization"),
        ("SQL Inner and Left Joins", "sql-normalization"),
        ("B+ Tree Indexing", "sql-normalization"),
        ("ACID Transactions", "sql-normalization"),
    ],
    "OS": [
        ("Deadlock Coffman Conditions", "os-deadlock"),
        ("Banker's Algorithm", "os-deadlock"),
        ("Round Robin Scheduling", "os-deadlock"),
        ("Virtual Memory Paging", "os-deadlock"),
        ("Mutex vs Semaphore", "os-deadlock"),
    ],
    "Computer Networks": [
        ("TCP 3-Way Handshake", "tcp-handshake"),
        ("OSI 7 Layers", "tcp-handshake"),
        ("DNS Resolution", "tcp-handshake"),
        ("HTTP vs HTTPS TLS", "tcp-handshake"),
        ("Subnetting and CIDR", "tcp-handshake"),
    ],
    "Mathematics": [
        ("Derivatives and Tangent Slope", "derivatives"),
        ("Chain Rule Differentiation", "derivatives"),
        ("Definite Integration", "derivatives"),
        ("Eigenvalues and Vectors", "derivatives"),
        ("Bayes Theorem Probability", "derivatives"),
    ],
}

INTENT_TEMPLATES: Dict[str, List[str]] = {
    "conceptual_explanation": [
        "Explain {topic} in {subject} with a simple intuitive real-world example.",
        "Why do we use {topic} and how does it work conceptually?",
        "Bhaiya {topic} kya hota hai aur aasan bhasha me samjha do.",
        "Mujhe {topic} ka basic idea samajh nahi aaya, step by step batayein.",
        "What is the core intuition behind {topic} for beginners?",
        "Can you clarify the difference and purpose of {topic}?",
    ],
    "numerical_problem": [
        "Solve a numerical problem on {topic} step by step.",
        "Calculate the exact output value for this {topic} example problem.",
        "Is {topic} numerical ko solve karke dikhao with values.",
        "Find the numerical answer when n=8 in {topic} calculation.",
        "Work out a numeric exercise involving {topic} and check my step.",
    ],
    "code_debugging": [
        "Debug my code for {topic}, it throws an infinite loop or wrong output.",
        "Why is my {topic} implementation failing edge cases on empty input?",
        "Mera {topic} code segmentation fault ya stack overflow de raha hai, galti kahan hai?",
        "Fix the off-by-one bug in my {topic} function.",
        "What mistake is causing wrong answer in this {topic} snippet?",
    ],
    "algorithm_tracing": [
        "Dry run and trace {topic} step by step on sample input [4, 8, 12, 16, 23].",
        "Show each iteration and pointer or stack state while executing {topic}.",
        "{topic} ka dry run karke dikhao ki variables har step par kaise badalte hain.",
        "Trace the execution order and intermediate state transitions of {topic}.",
        "Walk through iteration 1, 2, 3 of {topic} on a small test case.",
    ],
    "formula_explanation": [
        "Derive and explain the main formula or recurrence relation for {topic}.",
        "What does each variable mean in the {topic} mathematical equation?",
        "{topic} ka formula kaise derive hota hai aur kab apply karna chahiye?",
        "Break down the mathematical equation and Big-O formula of {topic}.",
        "Explain the recurrence formula and complexity expression in {topic}.",
    ],
    "programming_problem": [
        "Write clean Python and C++ code to solve a classic {topic} coding problem.",
        "How do I implement {topic} from scratch in an interview coding round?",
        "{topic} ka complete program likh kar dikhao with input and output.",
        "Solve this coding challenge using {topic} optimally.",
        "Build a working function demonstrating {topic} for competitive programming.",
    ],
    "theory_question": [
        "What are the formal properties, assumptions, and limitations of {topic}?",
        "Compare advantages and disadvantages of {topic} for university exam theory.",
        "Exam ke liye {topic} ke key theoretical points aur definitions batao.",
        "List the necessary conditions and formal theorem statement for {topic}.",
        "Write short structured exam notes on {topic}.",
    ],
    "diagram_explanation": [
        "Visualize {topic} with a step-by-step diagram showing how nodes or flows move.",
        "Draw and explain a visual diagram or plot illustrating {topic}.",
        "{topic} ko diagram aur animation ke through dikhao kaise flow chalta hai.",
        "Show the visual architecture and state diagram of {topic}.",
        "Illustrate {topic} graphically so I can picture the mechanism.",
    ],
}


def quality_check_questions(df: pd.DataFrame) -> pd.DataFrame:
    """Enforces length, UTF-8, PII scrubbing, deduplication, and class balance checks."""
    df = df.copy()
    df["text"] = df["text"].astype(str).apply(lambda s: PII_RE.sub("[REDACTED]", s).strip())
    df = df[df["text"].str.split().str.len().between(3, 256)]
    df = df.drop_duplicates(subset=["text"]).reset_index(drop=True)

    min_intent_count = int(df["intent"].value_counts().min())
    min_subject_count = int(df["subject"].value_counts().min())
    assert min_intent_count >= 50, f"Intent class imbalance: min count {min_intent_count} < 50"
    assert min_subject_count >= 50, f"Subject class imbalance: min count {min_subject_count} < 50"
    return df


def build_question_classification_dataset(seed: int = 42) -> Dict:
    rng = random.Random(seed)
    rows: List[Dict] = []

    modifiers_en = ["", "please", "quickly", "in simple terms", "for exam prep", "step by step"]
    modifiers_hinglish = ["", "yaar", "sir", "jaldi", "samjhao", "exam ke liye"]

    idx = 0
    for subject, topic_list in SUBJECT_TOPICS.items():
        for intent, templates in INTENT_TEMPLATES.items():
            for topic, concept_slug in topic_list:
                for tmpl in templates:
                    base_q = tmpl.format(topic=topic, subject=subject)
                    is_hinglish = any(w in base_q.lower() for w in ["bhaiya", "kya", "samjha", "kaise", "dikhao", "mera", "batao"])
                    mod = rng.choice(modifiers_hinglish if is_hinglish else modifiers_en)
                    text = f"{base_q} ({mod})".strip() if mod and rng.random() < 0.45 else base_q
                    rows.append({
                        "id": f"q_{idx:05d}",
                        "text": text,
                        "intent": intent,
                        "subject": subject,
                        "concept_slug": concept_slug,
                        "language": "hinglish" if is_hinglish else "english",
                        "source": "curated_seed",
                    })
                    idx += 1

    df = quality_check_questions(pd.DataFrame(rows))
    df["strat_key"] = df["intent"] + "__" + df["subject"]

    sss1 = StratifiedShuffleSplit(n_splits=1, test_size=0.30, random_state=seed)
    train_idx, temp_idx = next(sss1.split(df, df["strat_key"]))
    train_df = df.iloc[train_idx].reset_index(drop=True)
    temp_df = df.iloc[temp_idx].reset_index(drop=True)

    sss2 = StratifiedShuffleSplit(n_splits=1, test_size=0.50, random_state=seed)
    val_idx, test_idx = next(sss2.split(temp_df, temp_df["strat_key"]))
    val_df = temp_df.iloc[val_idx].reset_index(drop=True)
    test_df = temp_df.iloc[test_idx].reset_index(drop=True)

    # Zero-overlap cross-split leakage assertion
    train_texts = set(train_df["text"])
    assert not (train_texts & set(val_df["text"])), "Train/Val leakage detected"
    assert not (train_texts & set(test_df["text"])), "Train/Test leakage detected"

    for split_name, split_df in [("questions_dataset", df), ("questions_train", train_df), ("questions_val", val_df), ("questions_test", test_df)]:
        out_path = DATA_DIR / f"{split_name}.jsonl"
        split_df.drop(columns=["strat_key"]).to_json(out_path, orient="records", lines=True)

    digest = hashlib.sha256((DATA_DIR / "questions_dataset.jsonl").read_bytes()).hexdigest()[:16]
    return {
        "total_samples": len(df),
        "train": len(train_df),
        "val": len(val_df),
        "test": len(test_df),
        "hinglish_ratio": round(float((df["language"] == "hinglish").mean()), 3),
        "dataset_hash": digest,
    }


def build_synthetic_kt_benchmark(num_students: int = 120, seq_len: int = 25, seed: int = 42) -> Dict:
    """
    Generates benchmark sequential student interaction logs strictly tagged `is_synthetic=True`
    for reproducible model pipeline verification and offline BKT vs XGBoost comparison.
    """
    rng = random.Random(seed)
    concepts = ["arrays", "sorted-arrays", "binary-search", "binary-search-on-answer", "recursion", "dynamic-programming", "tcp-handshake", "derivatives"]
    rows = []

    for s_idx in range(num_students):
        student_id = f"synth_stu_{s_idx:03d}"
        base_ability = rng.uniform(0.25, 0.85)
        concept_ability = {c: min(0.95, max(0.1, base_ability + rng.uniform(-0.2, 0.2))) for c in concepts}
        attempts_map = {c: 0 for c in concepts}
        correct_map = {c: 0 for c in concepts}
        streak_map = {c: 0 for c in concepts}

        for step in range(seq_len):
            c = concepts[step % len(concepts)]
            diff = rng.randint(1, 5)
            hints = rng.choice([0, 0, 0, 1, 2])
            time_sec = rng.randint(15, 240)
            prev_acc = correct_map[c] / attempts_map[c] if attempts_map[c] > 0 else 0.5
            p_true = min(0.96, max(0.05, concept_ability[c] - 0.06 * (diff - 2) + 0.05 * prev_acc - 0.05 * hints))
            is_correct = 1 if rng.random() < p_true else 0

            rows.append({
                "student_id": student_id,
                "concept_slug": c,
                "attempt_idx": attempts_map[c] + 1,
                "difficulty": diff,
                "hints_used": hints,
                "time_spent_sec": time_sec,
                "prev_accuracy": round(prev_acc, 4),
                "streak": streak_map[c],
                "days_since_last": round(rng.uniform(0.1, 7.0), 2),
                "prereq_mastery": round(min(1.0, base_ability + 0.05 * prev_acc), 4),
                "is_correct": is_correct,
                "is_synthetic": True,
                "timestamp_idx": step,
            })

            attempts_map[c] += 1
            correct_map[c] += is_correct
            streak_map[c] = (streak_map[c] + 1) if is_correct else 0
            if is_correct:
                concept_ability[c] = min(0.98, concept_ability[c] + 0.08)

    df = pd.DataFrame(rows)
    # Data quality checks
    assert (df["time_spent_sec"] >= 0).all()
    assert df["is_correct"].isin([0, 1]).all()
    df["time_spent_sec"] = df["time_spent_sec"].clip(upper=1800)

    out_path = DATA_DIR / "kt_interactions_benchmark.csv"
    df.to_csv(out_path, index=False)
    return {"rows": len(df), "students": num_students, "is_synthetic": True}


def build_curated_question_bank() -> int:
    bank = [
        {"question_id": "qb_arr_1", "concept_slug": "arrays", "subject": "DSA", "difficulty": 1, "prompt": "Find the maximum element and its index in an unsorted array in O(n) time."},
        {"question_id": "qb_arr_2", "concept_slug": "arrays", "subject": "DSA", "difficulty": 2, "prompt": "Use Two Pointers on a sorted array to find a pair summing to target K."},
        {"question_id": "qb_sort_1", "concept_slug": "sorted-arrays", "subject": "DSA", "difficulty": 2, "prompt": "Trace Merge Sort splitting [38, 27, 43, 3, 9, 82] and merging sorted halves."},
        {"question_id": "qb_bs_1", "concept_slug": "binary-search", "subject": "DSA", "difficulty": 2, "prompt": "Trace Binary Search to find target 23 in [4, 8, 12, 16, 23, 38, 56]."},
        {"question_id": "qb_bs_2", "concept_slug": "binary-search", "subject": "DSA", "difficulty": 3, "prompt": "Find the first and last occurrence of a duplicate value in a sorted array."},
        {"question_id": "qb_bsa_1", "concept_slug": "binary-search-on-answer", "subject": "DSA", "difficulty": 3, "prompt": "Find floor(sqrt(N)) using Binary Search on Answer without built-in sqrt()."},
        {"question_id": "qb_bsa_2", "concept_slug": "binary-search-on-answer", "subject": "DSA", "difficulty": 4, "prompt": "Allocate minimum number of pages among M students using binary search on answer space."},
        {"question_id": "qb_rec_1", "concept_slug": "recursion", "subject": "Programming", "difficulty": 2, "prompt": "Trace factorial(4) showing every push and pop on the recursion call stack."},
        {"question_id": "qb_cs_1", "concept_slug": "call-stack", "subject": "Programming", "difficulty": 2, "prompt": "Explain why missing a base case leads to stack overflow using stack frames."},
        {"question_id": "qb_dp_1", "concept_slug": "dynamic-programming", "subject": "DSA", "difficulty": 3, "prompt": "Solve Climbing Stairs using bottom-up tabulation and state recurrence."},
        {"question_id": "qb_dp_2", "concept_slug": "dynamic-programming", "subject": "DSA", "difficulty": 4, "prompt": "Fill the 2D table for 0/1 Knapsack with weights [2, 3, 4] and capacity 5."},
        {"question_id": "qb_bfs_1", "concept_slug": "graph-traversal", "subject": "DSA", "difficulty": 3, "prompt": "Run BFS starting from node A and track visited set and queue state."},
        {"question_id": "qb_oop_1", "concept_slug": "oop-polymorphism", "subject": "OOP", "difficulty": 2, "prompt": "Compare compile-time method overloading with runtime method overriding."},
        {"question_id": "qb_dbms_1", "concept_slug": "sql-normalization", "subject": "DBMS", "difficulty": 2, "prompt": "Decompose a table with partial and transitive dependencies into 3NF."},
        {"question_id": "qb_os_1", "concept_slug": "os-deadlock", "subject": "OS", "difficulty": 3, "prompt": "Check whether a resource allocation state has a safe sequence using Banker's Algorithm."},
        {"question_id": "qb_net_1", "concept_slug": "tcp-handshake", "subject": "Computer Networks", "difficulty": 2, "prompt": "Walk through SYN, SYN-ACK, and ACK sequence/acknowledgment numbers in TCP."},
        {"question_id": "qb_math_1", "concept_slug": "derivatives", "subject": "Mathematics", "difficulty": 2, "prompt": "Find the equation of the tangent line to f(x) = x^2 + 3x at x = 2."},
    ]
    (DATA_DIR / "question_bank.json").write_text(json.dumps(bank, indent=2), encoding="utf-8")
    return len(bank)


if __name__ == "__main__":
    q_stats = build_question_classification_dataset()
    kt_stats = build_synthetic_kt_benchmark()
    qb_count = build_curated_question_bank()
    print(json.dumps({"question_dataset": q_stats, "kt_benchmark": kt_stats, "question_bank": qb_count}, indent=2))
