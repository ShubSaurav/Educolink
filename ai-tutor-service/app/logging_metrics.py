import json
import logging
import time
import uuid
from collections import defaultdict
from threading import Lock
from typing import Any, Dict


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: Dict[str, Any] = {
            "timestamp": self.formatTime(record, "%Y-%m-%dT%H:%M:%S"),
            "level": record.levelname,
            "service": "educolink-ai-tutor",
            "logger": record.name,
            "message": record.getMessage(),
        }
        extra = getattr(record, "extra_fields", None)
        if isinstance(extra, dict):
            payload.update(extra)
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def get_logger(name: str = "ai_tutor") -> logging.Logger:
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        logger.propagate = False
    return logger


class MetricsRegistry:
    """Lightweight thread-safe Prometheus-compatible metrics collector."""

    def __init__(self) -> None:
        self._lock = Lock()
        self.counters: Dict[str, float] = defaultdict(float)
        self.latency_sums: Dict[str, float] = defaultdict(float)
        self.latency_counts: Dict[str, int] = defaultdict(int)

    def inc(self, metric: str, value: float = 1.0) -> None:
        with self._lock:
            self.counters[metric] += value

    def observe_latency(self, op: str, ms: float) -> None:
        with self._lock:
            self.latency_sums[op] += ms
            self.latency_counts[op] += 1

    def render_prometheus(self) -> str:
        lines = []
        with self._lock:
            for k, v in sorted(self.counters.items()):
                safe_name = k.replace(".", "_").replace("-", "_")
                lines.append(f"# TYPE {safe_name} counter")
                lines.append(f"{safe_name} {v}")
            for op, total_ms in sorted(self.latency_sums.items()):
                cnt = self.latency_counts[op]
                safe_op = op.replace(".", "_").replace("-", "_")
                lines.append(f"# TYPE ai_tutor_{safe_op}_latency_ms_sum counter")
                lines.append(f"ai_tutor_{safe_op}_latency_ms_sum {total_ms:.2f}")
                lines.append(f"ai_tutor_{safe_op}_latency_ms_count {cnt}")
        return "\n".join(lines) + ("\n" if lines else "")


metrics = MetricsRegistry()


def new_request_id() -> str:
    return f"req_{uuid.uuid4().hex[:12]}"


def now_ms() -> float:
    return time.perf_counter() * 1000.0
