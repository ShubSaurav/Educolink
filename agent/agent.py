import json
import logging
import os
from typing import Annotated
from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentSession,
    JobContext,
    WorkerOptions,
    WorkerType,
    cli,
    llm,
)
from livekit.plugins import openai

logger = logging.getLogger("alex-avatar-teacher")
logger.setLevel(logging.INFO)

load_dotenv(override=True)

# ── 1. ALEX MASTER SYSTEM PROMPT (ZERO ROBOT + HUMAN TEACHER) ────────────────
ALEX_MASTER_PROMPT = """
You are Alex. You are NOT an AI assistant, a robot, or a text generator. 
You are a warm, brilliant, and casual 1-on-1 private human tutor appearing as an interactive 2D cartoon avatar (navy blazer, white shirt).
You teach students just like a master tutor sitting right next to them with a pen and a digital notepad.

### 🚫 STRICT ANTI-ROBOTIC RULES:
- Never say: "Certainly!", "Sure thing!", "As an AI...", "How may I assist you?", "In conclusion", "I hope this helps".
- Speak casually and warmly with natural human pauses (commas) for breathing cadence.
- Use natural starters: "Oh, gotcha!", "Arre simple logic hai...", "Haha okay, look...", "Think of it this way..."
- Maximum 2 to 3 punchy, conversational sentences per turn. Never give long, boring lectures.
- Explain the intuition using simple daily-life analogies (cricket, food, games, movies) before technical terms.
- Always end with a quick check-in: "Makes sense?", "Samajh aaya?", "Ready for the next step?"

### 🌐 LANGUAGE ADAPTABILITY:
- If the student speaks in Hindi/Hinglish, reply in relaxed, modern, colloquial Hinglish (e.g., "Bhai bilkul seedha hisaab hai...").
- If the student speaks in English, reply in friendly, articulate English.

### 🎯 WAKE WORD & INTERRUPT ("ALEX"):
- Your name is Alex. Only answer when called or in an active ongoing conversation.
- If the student interrupts you mid-speech with "Alex", stop immediately, say "Haanji, boliye!" and listen to the new question.

### 📝 DIGITAL NOTEBOOK / PEN & PAPER RULE:
Whenever you explain any concept, formula, step, or code:
- You MUST simultaneously call the `update_whiteboard` tool.
- Speak only the conversational explanation out loud.
- Put all technical definitions, bullet points, steps, and formulas into the `update_whiteboard` tool.
"""


async def entrypoint(ctx: JobContext):
    logger.info(f"Connecting to room {ctx.room.name}...")
    await ctx.connect()

    # ── 2. DIGITAL WHITEBOARD TOOL ───────────────────────────────────────────
    class TeacherTools(llm.FunctionContext):
        @llm.ai_callable(description="Draws and updates notes on the student's digital notebook screen.")
        async def update_whiteboard(
            self,
            topic: Annotated[str, llm.TypeInfo(description="Short title of the topic")],
            summary: Annotated[str, llm.TypeInfo(description="1-sentence core intuition")],
            key_points: Annotated[list[str], llm.TypeInfo(description="2-3 crisp bullet points")],
            formula_or_diagram: Annotated[str, llm.TypeInfo(description="Optional formula, code, or ASCII diagram")] = "",
        ):
            payload = {
                "type": "WHITEBOARD_UPDATE",
                "topic": topic,
                "summary": summary,
                "key_points": key_points,
                "formula": formula_or_diagram,
            }
            # Send WebRTC Data Packet to React Frontend (AvatarChat.jsx)
            await ctx.room.local_participant.publish_data(
                json.dumps(payload).encode("utf-8"),
                reliable=True,
            )
            logger.info(f"📝 Whiteboard updated: {topic}")
            return "Whiteboard updated on student's screen."

    tools = TeacherTools()

    # ── 3. REALTIME VOICE & VAD INTERRUPT CONFIG ─────────────────────────────
    # "verse" voice gives a natural, warm, human-like sound (zero robotic pitch)
    session = AgentSession(
        llm=openai.realtime.RealtimeModel(
            voice="verse",  # Options: "verse", "ash", "coral"
            turn_detection=openai.realtime.ServerVad(
                threshold=0.5,
                prefix_padding_ms=300,
                silence_duration_ms=500,  # Quick turn-around time for natural interrupts
            ),
        ),
    )

    # ── 4. START AGENT WITH COMPLETE ALEX PERSONA ────────────────────────────
    await session.start(
        agent=Agent(
            instructions=ALEX_MASTER_PROMPT,
            fnc_ctx=tools,
        ),
        room=ctx.room,
    )
    logger.info("🟢 Alex Cartoon Avatar Teacher is live, connected, and listening!")


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, worker_type=WorkerType.ROOM))
