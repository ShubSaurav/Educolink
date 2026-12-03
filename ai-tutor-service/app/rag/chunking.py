import re
from dataclasses import dataclass
from typing import List


HEADING_RE = re.compile(r"^(?:#{1,4}\s+.+|[A-Z][A-Za-z0-9\s,&:-]{3,60}:?)$")


@dataclass
class TextChunk:
    chunk_index: int
    page_number: int
    section_heading: str
    content: str


def chunk_pages(
    pages: List[tuple[int, str]],
    target_chars: int = 1600,
    overlap_chars: int = 240,
) -> List[TextChunk]:
    """
    Metadata-aware recursive chunker preserving page numbers and nearest section heading.
    ~1600 chars approximates ~400 tokens with ~60 tokens overlap.
    """
    chunks: List[TextChunk] = []
    chunk_idx = 0
    current_heading = "Overview"

    for page_num, raw_text in pages:
        text = str(raw_text or "").replace("\r\n", "\n").strip()
        if not text:
            continue

        paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
        buffer = ""
        buffer_heading = current_heading

        for para in paragraphs:
            first_line = para.split("\n", 1)[0].strip()
            if len(first_line) <= 75 and HEADING_RE.match(first_line):
                current_heading = first_line.lstrip("#").strip().rstrip(":")
                if not buffer:
                    buffer_heading = current_heading

            if len(buffer) + len(para) + 2 <= target_chars:
                buffer = f"{buffer}\n\n{para}".strip() if buffer else para
            else:
                if buffer:
                    chunks.append(
                        TextChunk(
                            chunk_index=chunk_idx,
                            page_number=page_num,
                            section_heading=buffer_heading,
                            content=buffer,
                        )
                    )
                    chunk_idx += 1
                    tail = buffer[-overlap_chars:].strip()
                    buffer = f"{tail}\n\n{para}".strip() if tail else para
                    buffer_heading = current_heading
                else:
                    # Single paragraph exceeds target_chars: split cleanly on sentence/char boundaries
                    start = 0
                    while start < len(para):
                        end = min(len(para), start + target_chars)
                        piece = para[start:end].strip()
                        if piece:
                            chunks.append(
                                TextChunk(
                                    chunk_index=chunk_idx,
                                    page_number=page_num,
                                    section_heading=current_heading,
                                    content=piece,
                                )
                            )
                            chunk_idx += 1
                        if end >= len(para):
                            break
                        start = max(start + 1, end - overlap_chars)
                    buffer = ""

        if buffer:
            chunks.append(
                TextChunk(
                    chunk_index=chunk_idx,
                    page_number=page_num,
                    section_heading=buffer_heading,
                    content=buffer,
                )
            )
            chunk_idx += 1

    return chunks
