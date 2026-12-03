import uuid
from typing import Any, Dict, List, Optional
from ..schemas.visualization import VisualizationSpec, validate_visualization_spec


def build_safe_visualization(
    candidate_spec: Optional[Dict[str, Any]],
    topic: str,
    subject: str,
    steps_summary: Optional[List[Dict[str, Any]]] = None,
) -> VisualizationSpec:
    """
    Validates any LLM-generated visualization_spec against strict Pydantic union schemas.
    If candidate_spec is absent or invalid, deterministically synthesizes a rich template
    for supported topics or a clean fallback_concept_cards visualization.
    Never executes eval() or LLM code.
    """
    if candidate_spec:
        try:
            validated = validate_visualization_spec(candidate_spec)
            if validated is not None:
                return validated
        except Exception:
            pass

    lower = f"{topic} {subject}".lower()
    viz_id = f"viz_{uuid.uuid4().hex[:8]}"

    if "square root" in lower or "binary search on answer" in lower:
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "dsa_array_pointers",
            "title": "Binary Search on Answer Space: sqrt(16)",
            "subject": "DSA",
            "total_steps": 3,
            "fallback_summary": "Search integer candidates [0..16] by halving the range with mid*mid <= 16.",
            "steps": [
                {
                    "step_number": 1,
                    "caption": "Start with answer range [0..8], mid=4. Since 4*4=16 <= 16, candidate=4!",
                    "array": [0, 1, 2, 3, 4, 5, 6, 7, 8],
                    "pointers": {"low": 0, "mid": 4, "high": 8},
                    "active_indices": [4],
                    "eliminated_indices": [],
                    "found_index": None,
                },
                {
                    "step_number": 2,
                    "caption": "Check higher half low=5, high=8, mid=6. 6*6=36 > 16 so discard [6..8].",
                    "array": [0, 1, 2, 3, 4, 5, 6, 7, 8],
                    "pointers": {"low": 5, "mid": 6, "high": 8},
                    "active_indices": [6],
                    "eliminated_indices": [0, 1, 2, 3, 6, 7, 8],
                    "found_index": None,
                },
                {
                    "step_number": 3,
                    "caption": "Check mid=5 (25 > 16), loop ends; best valid integer sqrt(16) is 4.",
                    "array": [0, 1, 2, 3, 4, 5, 6, 7, 8],
                    "pointers": {"ans": 4},
                    "active_indices": [4],
                    "eliminated_indices": [0, 1, 2, 3, 5, 6, 7, 8],
                    "found_index": 4,
                },
            ],
        })

    if "binary search" in lower:
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "dsa_array_pointers",
            "title": "Binary Search Step-by-Step (Target = 23)",
            "subject": "DSA",
            "total_steps": 3,
            "fallback_summary": "Compare target 23 against mid element and discard half the array each step.",
            "steps": [
                {
                    "step_number": 1,
                    "caption": "low=0, high=6 -> mid=3 (value 16). 16 < 23 so move low = mid + 1.",
                    "array": [4, 8, 12, 16, 23, 38, 56],
                    "pointers": {"low": 0, "mid": 3, "high": 6},
                    "active_indices": [3],
                    "eliminated_indices": [],
                    "found_index": None,
                },
                {
                    "step_number": 2,
                    "caption": "low=4, high=6 -> mid=5 (value 38). 38 > 23 so move high = mid - 1.",
                    "array": [4, 8, 12, 16, 23, 38, 56],
                    "pointers": {"low": 4, "mid": 5, "high": 6},
                    "active_indices": [5],
                    "eliminated_indices": [0, 1, 2, 3],
                    "found_index": None,
                },
                {
                    "step_number": 3,
                    "caption": "low=4, high=4 -> mid=4 (value 23 == target). Found at index 4!",
                    "array": [4, 8, 12, 16, 23, 38, 56],
                    "pointers": {"low": 4, "mid": 4, "high": 4},
                    "active_indices": [4],
                    "eliminated_indices": [0, 1, 2, 3, 5, 6],
                    "found_index": 4,
                },
            ],
        })

    if any(k in lower for k in ["bfs", "dfs", "graph", "tree"]):
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "dsa_tree_graph",
            "title": f"{topic or 'Graph BFS'} Traversal",
            "subject": "DSA",
            "directed": False,
            "total_steps": 3,
            "fallback_summary": "BFS visits vertices level-by-level using a FIFO Queue.",
            "nodes": [
                {"id": "A", "label": "A", "x": 180, "y": 40},
                {"id": "B", "label": "B", "x": 90, "y": 130},
                {"id": "C", "label": "C", "x": 270, "y": 130},
                {"id": "D", "label": "D", "x": 50, "y": 220},
                {"id": "E", "label": "E", "x": 150, "y": 220},
            ],
            "edges": [
                {"source": "A", "target": "B"},
                {"source": "A", "target": "C"},
                {"source": "B", "target": "D"},
                {"source": "B", "target": "E"},
            ],
            "steps": [
                {"step_number": 1, "caption": "Start at A: mark visited and enqueue neighbors B, C.", "active_node": "A", "visited_nodes": ["A"], "frontier_structure": {"label": "Queue", "items": ["B", "C"]}},
                {"step_number": 2, "caption": "Pop B: mark visited and enqueue children D, E.", "active_node": "B", "visited_nodes": ["A", "B"], "frontier_structure": {"label": "Queue", "items": ["C", "D", "E"]}},
                {"step_number": 3, "caption": "Pop C, then D and E to finish level-order traversal.", "active_node": "C", "visited_nodes": ["A", "B", "C", "D", "E"], "frontier_structure": {"label": "Queue", "items": []}},
            ],
        })

    if any(k in lower for k in ["dp", "dynamic programming", "knapsack"]):
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "dsa_dp_table",
            "title": "Dynamic Programming Table Transition",
            "subject": "DSA",
            "row_headers": ["i=0", "i=1 (w=2,v=3)"],
            "col_headers": ["W=0", "W=1", "W=2", "W=3"],
            "recurrence_katex": "dp[i][w] = \\max(dp[i-1][w],\\; v_i + dp[i-1][w-w_i])",
            "total_steps": 2,
            "fallback_summary": "Each DP cell combines previously solved subproblems.",
            "steps": [
                {"step_number": 1, "caption": "Base row i=0 initialized to 0 for all capacities.", "matrix": [[0, 0, 0, 0], [0, None, None, None]], "target_cell": [1, 0], "dependency_cells": [[0, 0]]},
                {"step_number": 2, "caption": "At W=2, taking Item 1 adds v=3 to dp[0][0]=0 -> dp[1][2]=3.", "matrix": [[0, 0, 0, 0], [0, 0, 3, 3]], "target_cell": [1, 2], "dependency_cells": [[0, 2], [0, 0]]},
            ],
        })

    if any(k in lower for k in ["recursion", "call stack", "code", "debug", "python", "factorial"]):
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "code_execution_trace",
            "title": "Recursion & Call Stack Trace: fact(3)",
            "subject": "Programming",
            "language": "python",
            "code_lines": [
                "def fact(n):",
                "    if n <= 1: return 1",
                "    return n * fact(n - 1)",
                "ans = fact(3)",
            ],
            "total_steps": 3,
            "fallback_summary": "Calls push onto the call stack until base case n<=1, then unwind.",
            "steps": [
                {"step_number": 1, "caption": "fact(3) pauses at line 3 and calls fact(2).", "active_line": 3, "variables": {"n": 3}, "call_stack": [{"fn": "fact", "args": {"n": 3}, "status": "waiting"}]},
                {"step_number": 2, "caption": "fact(1) hits base case at line 2 and returns 1.", "active_line": 2, "variables": {"n": 1}, "call_stack": [{"fn": "fact", "args": {"n": 3}, "status": "waiting"}, {"fn": "fact", "args": {"n": 2}, "status": "waiting"}, {"fn": "fact", "args": {"n": 1}, "status": "returning 1"}]},
                {"step_number": 3, "caption": "Stack unwinds: 2*1=2, then 3*2=6 stored in ans.", "active_line": 4, "variables": {"ans": 6}, "call_stack": []},
            ],
        })

    if any(k in lower for k in ["derivative", "slope", "tangent", "calculus", "math", "plot", "function"]):
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "math_plot",
            "title": "Tangent Slope of f(x) = x^2 at x = 2",
            "subject": "Mathematics",
            "x_range": [-3.0, 4.0],
            "y_range": [-2.0, 12.0],
            "equation_katex": "f(x)=x^2,\\; f'(x)=2x",
            "total_steps": 2,
            "fallback_summary": "Plot f(x)=x^2 and tangent line y = 4x - 4 at x=2.",
            "steps": [
                {
                    "step_number": 1,
                    "caption": "Plot curve f(x) = x^2 across domain [-3, 3].",
                    "series": [{"label": "f(x) = x^2", "kind": "curve", "points": [[-3, 9], [-2, 4], [-1, 1], [0, 0], [1, 1], [2, 4], [3, 9]], "color": "#574db3"}],
                    "markers": [{"x": 2, "y": 4, "label": "Point (2, 4)"}],
                },
                {
                    "step_number": 2,
                    "caption": "Draw tangent line at x=2 with slope f'(2) = 4.",
                    "series": [
                        {"label": "f(x) = x^2", "kind": "curve", "points": [[-3, 9], [-2, 4], [-1, 1], [0, 0], [1, 1], [2, 4], [3, 9]], "color": "#574db3"},
                        {"label": "Tangent y=4x-4", "kind": "line", "points": [[0.5, -2], [2, 4], [3.5, 10]], "color": "#00685a"},
                    ],
                    "markers": [{"x": 2, "y": 4, "label": "Slope = 4"}],
                },
            ],
        })

    if any(k in lower for k in ["tcp", "handshake", "osi", "http", "packet", "network"]):
        return validate_visualization_spec({
            "schema_version": "1.0",
            "viz_id": viz_id,
            "viz_type": "network_diagram",
            "title": "TCP 3-Way Handshake Sequence",
            "subject": "Computer Networks",
            "total_steps": 3,
            "fallback_summary": "SYN -> SYN-ACK -> ACK establishes reliable TCP session state.",
            "nodes": [
                {"id": "client", "label": "Client", "role": "host", "x": 60, "y": 110},
                {"id": "server", "label": "Server", "role": "server", "x": 360, "y": 110},
            ],
            "edges": [{"id": "link1", "source": "client", "target": "server", "label": "TCP/IP Channel"}],
            "steps": [
                {"step_number": 1, "caption": "Step 1: Client sends SYN (seq=100) to Server.", "active_edge_id": "link1", "packet": {"from": "client", "to": "server", "label": "SYN (seq=100)", "protocol": "TCP"}, "node_states": {"client": "SYN_SENT", "server": "LISTEN"}},
                {"step_number": 2, "caption": "Step 2: Server replies SYN-ACK (seq=300, ack=101).", "active_edge_id": "link1", "packet": {"from": "server", "to": "client", "label": "SYN-ACK (ack=101)", "protocol": "TCP"}, "node_states": {"client": "SYN_SENT", "server": "SYN_RCVD"}},
                {"step_number": 3, "caption": "Step 3: Client sends ACK (ack=301). Connection ESTABLISHED.", "active_edge_id": "link1", "packet": {"from": "client", "to": "server", "label": "ACK (ack=301)", "protocol": "TCP"}, "node_states": {"client": "ESTABLISHED", "server": "ESTABLISHED"}},
            ],
        })

    # Universal safe fallback cards synced with teaching steps
    cards = []
    for idx, st in enumerate(steps_summary or [], start=1):
        cards.append({
            "step_number": idx,
            "caption": st.get("key_takeaway") or st.get("title") or f"Step {idx}",
            "heading": st.get("title") or f"Step {idx}",
            "bullets": [st.get("explanation", "")] if st.get("explanation") else [],
            "katex_formula": "",
        })
    if not cards:
        cards.append({
            "step_number": 1,
            "caption": f"Concept overview for {topic}",
            "heading": topic or "Concept Walkthrough",
            "bullets": ["Break the problem into small verifiable steps.", "Connect with prerequisite foundations."],
            "katex_formula": "",
        })

    return validate_visualization_spec({
        "schema_version": "1.0",
        "viz_id": viz_id,
        "viz_type": "fallback_concept_cards",
        "title": f"{topic or 'Concept'} Walkthrough",
        "subject": subject or "General",
        "total_steps": len(cards),
        "fallback_summary": f"Structured step cards for {topic}.",
        "steps": cards,
    })
