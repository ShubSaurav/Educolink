import asyncio
from app.evaluation.eval_rag import evaluate_rag
from app.llm.planner import TeachingPlanner
from app.schemas.tutor import TutorChatRequest
from app.schemas.visualization import validate_visualization_spec
from app.visualizations.builder import build_safe_visualization
import pytest


def test_rag_evaluation_benchmark(isolated_db):
    metrics = evaluate_rag(db=isolated_db)
    assert metrics["recall_at_5"] >= 0.75
    assert metrics["mrr"] >= 0.5


def test_binary_search_cross_question_memory_and_refusal(isolated_db):
    planner = TeachingPlanner(db=isolated_db)

    # First question: Binary Search
    r1 = asyncio.run(planner.handle_turn("stu_bs", TutorChatRequest(message="Explain Binary Search in DSA", subject="DSA")))
    assert r1.classified_subject == "DSA"
    assert r1.plan.visualization_spec is not None
    assert r1.plan.visualization_spec.viz_type == "dsa_array_pointers"

    # Follow-up question: Square root using Binary Search -> should connect to previous Binary Search memory!
    r2 = asyncio.run(planner.handle_turn("stu_bs", TutorChatRequest(message="Find square root using Binary Search", subject="DSA")))
    assert len(r2.plan.memory_links) >= 1
    assert "Binary Search" in r2.plan.tutor_reply

    # Strict citations mode on obscure nonexistent topic -> must refuse cleanly instead of fabricating citations
    r3 = asyncio.run(
        planner.handle_turn(
            "stu_bs",
            TutorChatRequest(message="Explain xyzzyx_nonexistent_quantum_banana_protocol_999", require_citations=True),
        )
    )
    assert r3.plan.pedagogical_stage == "refuse_insufficient_evidence"


def test_visualization_schema_validation_and_rejection():
    with pytest.raises(ValueError):
        validate_visualization_spec({"viz_type": "arbitrary_js_eval", "code": "alert(1)"})

    for topic, subj, expected in [
        ("Binary Search", "DSA", "dsa_array_pointers"),
        ("Graph BFS", "DSA", "dsa_tree_graph"),
        ("Knapsack DP", "DSA", "dsa_dp_table"),
        ("Recursion Call Stack", "Programming", "code_execution_trace"),
        ("Derivatives Tangent", "Mathematics", "math_plot"),
        ("TCP 3-Way Handshake", "Computer Networks", "network_diagram"),
        ("Completely Custom Topic", "History", "fallback_concept_cards"),
    ]:
        spec = build_safe_visualization(None, topic=topic, subject=subj)
        assert spec.viz_type == expected
