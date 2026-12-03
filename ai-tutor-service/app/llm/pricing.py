from typing import Tuple

# Approximate per-1M token prices in USD (used strictly for transparent usage budgeting & ledger tracking).
MODEL_PRICING_PER_1M: dict[str, Tuple[float, float]] = {
    "gemini-1.5-flash": (0.075, 0.30),
    "gemini-1.5-pro": (1.25, 5.00),
    "gemini-2.0-flash": (0.10, 0.40),
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4o": (2.50, 10.00),
    "deepseek-chat": (0.14, 0.28),
    "qwen/qwen3.6-27b": (0.20, 0.60),
    "offline-socratic-v1": (0.0, 0.0),
}


def estimate_tokens(text: str) -> int:
    """Fast heuristic token count (~4 chars per token for EN/Hinglish)."""
    if not text:
        return 0
    return max(1, (len(text) + 3) // 4)


def estimate_cost_usd(model: str, tokens_in: int, tokens_out: int) -> float:
    rate_in, rate_out = MODEL_PRICING_PER_1M.get(model, (0.20, 0.60))
    cost = (tokens_in / 1_000_000.0) * rate_in + (tokens_out / 1_000_000.0) * rate_out
    return round(cost, 6)
