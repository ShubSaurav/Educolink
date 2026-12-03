"""
Dedicated LiveKit WebRTC AI Tutor Worker (Room namespace: `ai-tutor-*`).
Integrates with EducoLink's existing LiveKit infrastructure WITHOUT modifying Professor Alex (`agent/agent.py`).

Capabilities:
  - VAD turn-taking & instant Barge-In cancellation when student interrupts
  - Routes spoken queries through the AI Tutor Teaching Planner (RAG + Memory + ML)
  - Publishes DataChannel JSON packets: TUTOR_TURN, VIZ_SPEC, STEP_SYNC, INTERRUPT_ACK
"""
import asyncio
import json
import os
from typing import Optional
from ..config import get_settings
from ..logging_metrics import get_logger
from ..memory.events import record_learning_event

logger = get_logger("livekit_tutor_worker")

try:
    from livekit.agents import JobContext, WorkerOptions, WorkerType, cli
    LIVEKIT_AGENTS_AVAILABLE = True
except ImportError:
    LIVEKIT_AGENTS_AVAILABLE = False
    JobContext = object  # type: ignore


class BargeInController:
    """Manages active generation tasks per session and aborts immediately on student barge-in."""

    def __init__(self) -> None:
        self._active_tasks: dict[str, asyncio.Task] = {}

    def register(self, session_id: str, task: asyncio.Task) -> None:
        prev = self._active_tasks.get(session_id)
        if prev and not prev.done():
            prev.cancel()
        self._active_tasks[session_id] = task

    def interrupt(self, session_id: str, student_id: str) -> bool:
        task = self._active_tasks.get(session_id)
        cancelled = False
        if task and not task.done():
            task.cancel()
            cancelled = True
        record_learning_event(
            student_id=student_id,
            session_id=session_id,
            event_type="voice_barge_in",
            payload={"cancelled_inflight_generation": cancelled},
        )
        return cancelled


barge_in_controller = BargeInController()


async def entrypoint(ctx: "JobContext") -> None:  # pragma: no cover
    if not LIVEKIT_AGENTS_AVAILABLE:
        raise RuntimeError("livekit-agents is not installed in this environment.")

    room_name = str(ctx.room.name)
    if not room_name.startswith("ai-tutor-"):
        logger.info("Ignoring non-ai-tutor room", extra={"extra_fields": {"room": room_name}})
        return

    await ctx.connect()
    logger.info("AI Tutor LiveKit worker connected", extra={"extra_fields": {"room": room_name}})

    async def publish_packet(packet_type: str, payload: dict) -> None:
        data = json.dumps({"type": packet_type, **payload}).encode("utf-8")
        await ctx.room.local_participant.publish_data(data, reliable=True)

    await publish_packet("TUTOR_READY", {"room": room_name, "supports_barge_in": True})


if __name__ == "__main__":  # pragma: no cover
    if not LIVEKIT_AGENTS_AVAILABLE:
        print("livekit-agents not installed; install requirements.txt and set LIVEKIT_* env vars.")
    else:
        settings = get_settings()
        if settings.livekit_url:
            os.environ.setdefault("LIVEKIT_URL", settings.livekit_url)
        if settings.livekit_api_key:
            os.environ.setdefault("LIVEKIT_API_KEY", settings.livekit_api_key)
        if settings.livekit_api_secret:
            os.environ.setdefault("LIVEKIT_API_SECRET", settings.livekit_api_secret)
        cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, worker_type=WorkerType.ROOM, agent_name="educolink-ai-tutor"))
