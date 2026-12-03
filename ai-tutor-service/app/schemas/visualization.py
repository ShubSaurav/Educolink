from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field, model_validator


# ── Strict Discriminated Union Visualization Schemas ──────────────────────────
# Zero eval(), zero arbitrary code execution: frontend validates identically with Zod.


class DsaArrayPointersStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    array: List[Union[int, float, str]] = Field(..., min_length=1, max_length=64)
    pointers: Dict[str, int] = Field(default_factory=dict)
    active_indices: List[int] = Field(default_factory=list)
    eliminated_indices: List[int] = Field(default_factory=list)
    found_index: Optional[int] = None


class DsaArrayPointersViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["dsa_array_pointers"] = "dsa_array_pointers"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="DSA")
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    steps: List[DsaArrayPointersStep] = Field(..., min_length=1)


class GraphNode(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    label: str = Field(..., min_length=1, max_length=80)
    x: float
    y: float


class GraphEdge(BaseModel):
    source: str = Field(..., min_length=1, max_length=40)
    target: str = Field(..., min_length=1, max_length=40)
    weight: Optional[Union[int, float, str]] = None


class FrontierStructure(BaseModel):
    label: str = Field(default="Queue", max_length=40)
    items: List[str] = Field(default_factory=list)


class DsaTreeGraphStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    active_node: Optional[str] = None
    visited_nodes: List[str] = Field(default_factory=list)
    frontier_structure: Optional[FrontierStructure] = None


class DsaTreeGraphViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["dsa_tree_graph"] = "dsa_tree_graph"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="DSA")
    directed: bool = False
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    nodes: List[GraphNode] = Field(..., min_length=1, max_length=40)
    edges: List[GraphEdge] = Field(default_factory=list, max_length=80)
    steps: List[DsaTreeGraphStep] = Field(..., min_length=1)


class DsaDpTableStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    matrix: List[List[Optional[Union[int, float, str]]]] = Field(..., min_length=1, max_length=20)
    target_cell: Optional[List[int]] = Field(default=None, min_length=2, max_length=2)
    dependency_cells: List[List[int]] = Field(default_factory=list)


class DsaDpTableViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["dsa_dp_table"] = "dsa_dp_table"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="DSA")
    row_headers: List[str] = Field(default_factory=list)
    col_headers: List[str] = Field(default_factory=list)
    recurrence_katex: str = Field(default="")
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    steps: List[DsaDpTableStep] = Field(..., min_length=1)


class CallStackFrame(BaseModel):
    fn: str = Field(..., min_length=1, max_length=60)
    args: Dict[str, Any] = Field(default_factory=dict)
    status: str = Field(default="running", max_length=80)


class CodeExecutionStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    active_line: int = Field(..., ge=1)
    variables: Dict[str, Any] = Field(default_factory=dict)
    call_stack: List[CallStackFrame] = Field(default_factory=list)


class CodeExecutionTraceViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["code_execution_trace"] = "code_execution_trace"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="Programming")
    language: str = Field(default="python", max_length=32)
    code_lines: List[str] = Field(..., min_length=1, max_length=80)
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    steps: List[CodeExecutionStep] = Field(..., min_length=1)


class MathSeries(BaseModel):
    label: str = Field(..., min_length=1, max_length=80)
    kind: Literal["curve", "line", "scatter", "vector"] = "curve"
    points: List[List[float]] = Field(..., min_length=2, max_length=200)
    color: str = Field(default="#574db3", max_length=24)


class MathMarker(BaseModel):
    x: float
    y: float
    label: str = Field(..., max_length=80)


class MathPlotStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    series: List[MathSeries] = Field(..., min_length=1, max_length=8)
    markers: List[MathMarker] = Field(default_factory=list)
    shaded_area: Optional[List[float]] = None


class MathPlotViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["math_plot"] = "math_plot"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="Mathematics")
    x_range: List[float] = Field(default=[-5.0, 5.0], min_length=2, max_length=2)
    y_range: List[float] = Field(default=[-5.0, 10.0], min_length=2, max_length=2)
    equation_katex: str = Field(default="")
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    steps: List[MathPlotStep] = Field(..., min_length=1)


class NetworkNode(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    label: str = Field(..., min_length=1, max_length=80)
    role: str = Field(default="node", max_length=32)
    x: float
    y: float


class NetworkEdge(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    source: str = Field(..., min_length=1, max_length=40)
    target: str = Field(..., min_length=1, max_length=40)
    label: str = Field(default="", max_length=60)


class NetworkPacket(BaseModel):
    from_node: str = Field(..., alias="from", min_length=1, max_length=40)
    to_node: str = Field(..., alias="to", min_length=1, max_length=40)
    label: str = Field(..., min_length=1, max_length=80)
    protocol: str = Field(default="TCP", max_length=24)

    model_config = {"populate_by_name": True}


class NetworkDiagramStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    active_edge_id: Optional[str] = None
    packet: Optional[NetworkPacket] = None
    node_states: Dict[str, str] = Field(default_factory=dict)


class NetworkDiagramViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["network_diagram"] = "network_diagram"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="Computer Networks")
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    nodes: List[NetworkNode] = Field(..., min_length=1, max_length=30)
    edges: List[NetworkEdge] = Field(default_factory=list, max_length=50)
    steps: List[NetworkDiagramStep] = Field(..., min_length=1)


class ConceptGraphNode(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    label: str = Field(..., min_length=1, max_length=80)
    mastery_pct: int = Field(default=25, ge=0, le=100)
    status: Literal["weak", "learning", "mastered"] = "learning"


class ConceptGraphEdge(BaseModel):
    source: str
    target: str
    relationship: Literal["PREREQUISITE_OF", "RELATED_TO", "PART_OF", "APPLIED_IN"] = "PREREQUISITE_OF"


class ConceptGraphStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    focus_node_id: Optional[str] = None


class ConceptGraphViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["concept_graph"] = "concept_graph"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="General")
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    nodes: List[ConceptGraphNode] = Field(..., min_length=1, max_length=30)
    edges: List[ConceptGraphEdge] = Field(default_factory=list, max_length=60)
    steps: List[ConceptGraphStep] = Field(..., min_length=1)


class FallbackConceptCardStep(BaseModel):
    step_number: int = Field(..., ge=1)
    caption: str = Field(..., min_length=1, max_length=400)
    heading: str = Field(..., min_length=1, max_length=120)
    bullets: List[str] = Field(default_factory=list, max_length=8)
    katex_formula: str = Field(default="", max_length=300)


class FallbackConceptCardsViz(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    viz_id: str = Field(..., min_length=1, max_length=64)
    viz_type: Literal["fallback_concept_cards"] = "fallback_concept_cards"
    title: str = Field(..., min_length=1, max_length=160)
    subject: str = Field(default="General")
    total_steps: int = Field(..., ge=1)
    fallback_summary: str = Field(..., min_length=1, max_length=500)
    steps: List[FallbackConceptCardStep] = Field(..., min_length=1)


VisualizationSpec = Union[
    DsaArrayPointersViz,
    DsaTreeGraphViz,
    DsaDpTableViz,
    CodeExecutionTraceViz,
    MathPlotViz,
    NetworkDiagramViz,
    ConceptGraphViz,
    FallbackConceptCardsViz,
]


def validate_visualization_spec(raw: Any) -> Optional[VisualizationSpec]:
    """Strictly validates declarative JSON visualization specs; rejects arbitrary code or invalid types."""
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise ValueError("visualization_spec must be a JSON object")

    viz_type = raw.get("viz_type")
    mapping = {
        "dsa_array_pointers": DsaArrayPointersViz,
        "dsa_tree_graph": DsaTreeGraphViz,
        "dsa_dp_table": DsaDpTableViz,
        "code_execution_trace": CodeExecutionTraceViz,
        "math_plot": MathPlotViz,
        "network_diagram": NetworkDiagramViz,
        "concept_graph": ConceptGraphViz,
        "fallback_concept_cards": FallbackConceptCardsViz,
    }
    cls = mapping.get(viz_type)
    if cls is None:
        raise ValueError(f"Unsupported visualization type: {viz_type}")
    return cls.model_validate(raw)
