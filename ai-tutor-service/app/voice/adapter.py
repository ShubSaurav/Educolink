from typing import Any, Dict, Optional
import httpx
from ..config import Settings, get_settings


class VoiceProviderAdapter:
    """
    Provider-independent STT/TTS adapter.
    Supports OpenAI Audio endpoints when configured, and signals `browser_fallback`
    when cloud voice credentials or LiveKit are not configured.
    """

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()

    def get_voice_capabilities(self) -> Dict[str, Any]:
        livekit_ready = bool(
            self.settings.livekit_url.strip()
            and self.settings.livekit_api_key.strip()
            and self.settings.livekit_api_secret.strip()
        )
        openai_audio_ready = bool(self.settings.openai_api_key.strip())
        return {
            "primary_transport": "livekit_webrtc" if livekit_ready else "browser_fallback",
            "livekit_configured": livekit_ready,
            "livekit_url": self.settings.livekit_url if livekit_ready else None,
            "cloud_stt_tts_configured": openai_audio_ready,
            "supported_languages": ["english", "hindi", "hinglish"],
            "supports_barge_in": True,
        }

    async def transcribe_audio(self, audio_bytes: bytes, filename: str = "audio.webm", language_hint: str = "en") -> Dict[str, Any]:
        if not self.settings.openai_api_key.strip():
            raise RuntimeError("Cloud STT requires OPENAI_API_KEY; use browser Web Speech API fallback on client.")
        url = f"{self.settings.openai_base_url.rstrip('/')}/audio/transcriptions"
        lang_code = "hi" if language_hint == "hindi" else "en"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {self.settings.openai_api_key}"},
                files={"file": (filename, audio_bytes, "audio/webm")},
                data={"model": self.settings.openai_stt_model, "language": lang_code},
            )
            resp.raise_for_status()
            data = resp.json()
            return {"text": data.get("text", ""), "provider": "openai_whisper"}

    async def synthesize_speech(self, text: str) -> bytes:
        if not self.settings.openai_api_key.strip():
            raise RuntimeError("Cloud TTS requires OPENAI_API_KEY; use browser SpeechSynthesis fallback on client.")
        url = f"{self.settings.openai_base_url.rstrip('/')}/audio/speech"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {self.settings.openai_api_key}", "Content-Type": "application/json"},
                json={"model": self.settings.openai_tts_model, "voice": self.settings.openai_tts_voice, "input": text[:2000]},
            )
            resp.raise_for_status()
            return resp.content
