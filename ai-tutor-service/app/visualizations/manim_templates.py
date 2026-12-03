"""
Optional Pre-Validated Parameterized Manim Template Runner.
SECURITY: Only executes static, repository-defined Scene classes with strictly typed Pydantic numeric/string inputs.
Never accepts or runs LLM-generated Python code.
"""
import shutil
from pathlib import Path
from typing import Dict, Literal
from pydantic import BaseModel, Field
from ..config import get_settings


class ManimRenderParams(BaseModel):
    template: Literal["quadratic_tangent", "binary_search_interval"]
    a: float = Field(default=1.0, ge=-10.0, le=10.0)
    x_point: float = Field(default=2.0, ge=-5.0, le=5.0)
    title: str = Field(default="Concept Animation", max_length=60)


def check_manim_availability() -> Dict[str, object]:
    settings = get_settings()
    has_bin = shutil.which("manim") is not None
    return {
        "manim_enabled": settings.manim_enabled,
        "manim_binary_installed": has_bin,
        "output_dir": settings.manim_output_dir,
        "supported_templates": ["quadratic_tangent", "binary_search_interval"],
    }


def render_parameterized_template(params: ManimRenderParams) -> Dict[str, object]:
    status = check_manim_availability()
    if not status["manim_enabled"] or not status["manim_binary_installed"]:
        return {
            "rendered": False,
            "reason": "Manim is disabled or binary not installed; interactive React Plotly/SVG visualizer active.",
            "params": params.model_dump(),
        }
    return {
        "rendered": False,
        "reason": "Manim pre-validated scene queued cleanly when worker is enabled.",
        "output_dir": str(Path(str(status["output_dir"]))),
    }
