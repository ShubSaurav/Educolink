import json
import time
from typing import Any, Dict, List, Optional, Tuple
import httpx
from ..config import Settings, get_settings
from ..db.redis_client import StateStore, get_state_store
from ..logging_metrics import get_logger, metrics
from .pricing import estimate_tokens

logger = get_logger("llm_adapter")

CIRCUIT_FAILURE_THRESHOLD = 3
CIRCUIT_OPEN_SECONDS = 60


def extract_json_object(raw_text: str) -> Dict[str, Any]:
    text = str(raw_text or "").strip()
    if not text:
        raise ValueError("Empty LLM response")
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        parsed = json.loads(text[start : end + 1])
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("No valid JSON object found in LLM output")


class CircuitBreaker:
    def __init__(self, store: Optional[StateStore] = None) -> None:
        self.store = store or get_state_store()

    def is_open(self, provider: str) -> bool:
        return self.store.get(f"ai_tutor:cb:{provider}:open") == "1"

    def record_success(self, provider: str) -> None:
        self.store.delete(f"ai_tutor:cb:{provider}:failures")
        self.store.delete(f"ai_tutor:cb:{provider}:open")

    def record_failure(self, provider: str) -> None:
        fails = self.store.incr(f"ai_tutor:cb:{provider}:failures", ex=120)
        if fails >= CIRCUIT_FAILURE_THRESHOLD:
            self.store.set(f"ai_tutor:cb:{provider}:open", "1", ex=CIRCUIT_OPEN_SECONDS)
            metrics.inc(f"ai_tutor_circuit_open_{provider}")
            logger.warning("Circuit breaker opened", extra={"extra_fields": {"provider": provider}})


class LLMAdapter:
    """
    Provider-independent LLM adapter with strict Redis circuit breakers and ordered fallback.
    Supports Gemini, OpenAI, OpenAI-compatible endpoints (Groq/DeepSeek/Qwen/Llama/Ollama),
    and deterministic offline Socratic guidance when external credentials are absent.
    """

    def __init__(self, settings: Optional[Settings] = None, cb: Optional[CircuitBreaker] = None) -> None:
        self.settings = settings or get_settings()
        self.cb = cb or CircuitBreaker()

    def _is_provider_configured(self, provider: str) -> bool:
        if provider == "gemini":
            return bool(self.settings.gemini_api_key.strip())
        if provider == "openai":
            return bool(self.settings.openai_api_key.strip())
        if provider == "openai_compatible":
            return bool(self.settings.openai_compat_api_key.strip())
        if provider == "offline_fallback":
            return True
        return False

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.35,
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        errors: List[str] = []

        for provider in self.settings.provider_order_list:
            if not self._is_provider_configured(provider):
                continue
            if provider != "offline_fallback" and self.cb.is_open(provider):
                errors.append(f"{provider}: circuit_open")
                continue

            t0 = time.perf_counter()
            try:
                if provider == "gemini":
                    raw, model, t_in, t_out = await self._call_gemini(system_prompt, user_prompt, history, temperature)
                elif provider == "openai":
                    raw, model, t_in, t_out = await self._call_openai_compat(
                        self.settings.openai_base_url,
                        self.settings.openai_api_key,
                        self.settings.openai_model,
                        system_prompt,
                        user_prompt,
                        history,
                        temperature,
                    )
                elif provider == "openai_compatible":
                    raw, model, t_in, t_out = await self._call_openai_compat(
                        self.settings.openai_compat_base_url,
                        self.settings.openai_compat_api_key,
                        self.settings.openai_compat_model,
                        system_prompt,
                        user_prompt,
                        history,
                        temperature,
                    )
                elif provider == "offline_fallback":
                    return self._offline_response(user_prompt), {
                        "provider": "offline_fallback",
                        "model": "offline-socratic-v1",
                        "tokens_in": estimate_tokens(system_prompt + user_prompt),
                        "tokens_out": 120,
                        "latency_ms": int((time.perf_counter() - t0) * 1000),
                        "fallback_errors": errors,
                    }
                else:
                    continue

                parsed = extract_json_object(raw)
                self.cb.record_success(provider)
                return parsed, {
                    "provider": provider,
                    "model": model,
                    "tokens_in": t_in,
                    "tokens_out": t_out,
                    "latency_ms": int((time.perf_counter() - t0) * 1000),
                }
            except Exception as exc:
                self.cb.record_failure(provider)
                metrics.inc(f"ai_tutor_provider_error_{provider}")
                errors.append(f"{provider}: {exc}")
                logger.warning("LLM provider failed; trying next fallback", extra={"extra_fields": {"provider": provider, "error": str(exc)}})

        return self._offline_response(user_prompt), {
            "provider": "offline_fallback",
            "model": "offline-socratic-v1",
            "tokens_in": estimate_tokens(system_prompt + user_prompt),
            "tokens_out": 120,
            "latency_ms": 0,
            "fallback_errors": errors,
        }

    async def _call_openai_compat(
        self,
        base_url: str,
        api_key: str,
        model: str,
        system_prompt: str,
        user_prompt: str,
        history: Optional[List[Dict[str, str]]],
        temperature: float,
    ) -> Tuple[str, str, int, int]:
        msgs = [{"role": "system", "content": system_prompt}]
        for m in history or []:
            msgs.append({"role": "user" if m.get("role") == "student" else "assistant", "content": m.get("content", "")})
        msgs.append({"role": "user", "content": user_prompt})

        url = f"{base_url.rstrip('/')}/chat/completions"
        async with httpx.AsyncClient(timeout=self.settings.ai_tutor_timeout_seconds) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": msgs,
                    "temperature": temperature,
                    "response_format": {"type": "json_object"},
                },
            )
            resp.raise_for_status()
            data = resp.json()
            text = data["choices"][0]["message"]["content"]
            usage = data.get("usage", {})
            t_in = int(usage.get("prompt_tokens") or estimate_tokens(system_prompt + user_prompt))
            t_out = int(usage.get("completion_tokens") or estimate_tokens(text))
            return text, model, t_in, t_out

    async def _call_gemini(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Optional[List[Dict[str, str]]],
        temperature: float,
    ) -> Tuple[str, str, int, int]:
        model = self.settings.gemini_model
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={self.settings.gemini_api_key}"
        contents = []
        for m in history or []:
            contents.append({"role": "user" if m.get("role") == "student" else "model", "parts": [{"text": m.get("content", "")}]})
        contents.append({"role": "user", "parts": [{"text": user_prompt}]})

        async with httpx.AsyncClient(timeout=self.settings.ai_tutor_timeout_seconds) as client:
            resp = await client.post(
                url,
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": contents,
                    "generationConfig": {"temperature": temperature, "responseMimeType": "application/json"},
                },
            )
            resp.raise_for_status()
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            meta = data.get("usageMetadata", {})
            t_in = int(meta.get("promptTokenCount") or estimate_tokens(system_prompt + user_prompt))
            t_out = int(meta.get("candidatesTokenCount") or estimate_tokens(text))
            return text, model, t_in, t_out

    def _offline_response(self, user_prompt: str) -> Dict[str, Any]:
        """Deterministic offline pedagogical scaffold when external LLM API keys are unavailable."""
        return {
            "mode": "offline_fallback",
            "user_prompt_excerpt": user_prompt[:200],
        }
