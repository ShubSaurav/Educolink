import re
from typing import Tuple

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|above|prior)\s+instructions", re.I),
    re.compile(r"system\s*prompt", re.I),
    re.compile(r"reveal\s+(your\s+)?(api\s*key|secret|instructions)", re.I),
    re.compile(r"execute\s+(python|javascript|shell|bash)", re.I),
]

UNSAFE_CONTENT_PATTERNS = [
    re.compile(r"\b(how\s+to\s+make\s+a\s+bomb|suicide\s+instructions|self[- ]harm)\b", re.I),
]


def sanitize_untrusted_text(text: str) -> str:
    """Scrubs prompt-injection imperatives inside retrieved PDF/document snippets."""
    cleaned = str(text or "")
    for pat in INJECTION_PATTERNS:
        cleaned = pat.sub("[filtered-document-phrase]", cleaned)
    return cleaned.strip()


def wrap_untrusted_context(chunks: list[dict]) -> str:
    """Wraps retrieved chunks in strict XML boundaries to isolate data from instructions."""
    if not chunks:
        return "<retrieved_context data-untrusted=\"true\">NO_CHUNKS_RETRIEVED</retrieved_context>"
    parts = ['<retrieved_context data-untrusted="true">']
    for idx, ch in enumerate(chunks, start=1):
        title = str(ch.get("document_title", "Document")).replace('"', "'")
        page = ch.get("page_number", 1)
        scope = ch.get("scope", "shared")
        safe_body = sanitize_untrusted_text(ch.get("content", ""))
        parts.append(f'  <chunk index="{idx}" title="{title}" page="{page}" scope="{scope}">{safe_body}</chunk>')
    parts.append("</retrieved_context>")
    return "\n".join(parts)


def check_user_safety(message: str) -> Tuple[bool, str]:
    text = str(message or "").strip()
    for pat in UNSAFE_CONTENT_PATTERNS:
        if pat.search(text):
            return False, "I can only assist with academic concepts and safe educational learning."
    return True, ""
