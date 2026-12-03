import time
from typing import Optional
from ..config import Settings, get_settings
from ..logging_metrics import get_logger

logger = get_logger("redis_client")

try:
    import redis
except ImportError:  # pragma: no cover
    redis = None


class StateStore:
    """
    Redis-backed state store for circuit breakers, burst rate limits, and voice cancellation flags.
    Gracefully degrades to in-process TTL dictionary in local non-Redis development.
    """

    def __init__(self, redis_url: str = "") -> None:
        self._client = None
        self._mem_store: dict[str, tuple[str, float]] = {}
        self.mode = "in_memory_dev"

        if redis_url and redis is not None:
            try:
                client = redis.Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2)
                client.ping()
                self._client = client
                self.mode = "redis"
            except Exception as exc:
                logger.warning("Redis unavailable; falling back to in-memory store", extra={"extra_fields": {"error": str(exc)}})

    def ping(self) -> bool:
        if self._client is not None:
            try:
                return bool(self._client.ping())
            except Exception:
                return False
        return True

    def get(self, key: str) -> Optional[str]:
        if self._client is not None:
            return self._client.get(key)
        item = self._mem_store.get(key)
        if not item:
            return None
        val, exp = item
        if exp > 0 and time.time() > exp:
            self._mem_store.pop(key, None)
            return None
        return val

    def set(self, key: str, value: str, ex: int = 0) -> None:
        if self._client is not None:
            self._client.set(key, value, ex=ex if ex > 0 else None)
            return
        exp = (time.time() + ex) if ex > 0 else 0.0
        self._mem_store[key] = (str(value), exp)

    def incr(self, key: str, ex: int = 60) -> int:
        if self._client is not None:
            pipe = self._client.pipeline()
            pipe.incr(key)
            pipe.expire(key, ex, nx=True)
            res = pipe.execute()
            return int(res[0])
        current = self.get(key)
        nxt = int(current) + 1 if current else 1
        self.set(key, str(nxt), ex=ex)
        return nxt

    def delete(self, key: str) -> None:
        if self._client is not None:
            self._client.delete(key)
        else:
            self._mem_store.pop(key, None)


_store: Optional[StateStore] = None


def get_state_store(settings: Optional[Settings] = None) -> StateStore:
    global _store
    if _store is None:
        cfg = settings or get_settings()
        _store = StateStore(cfg.redis_url)
    return _store
