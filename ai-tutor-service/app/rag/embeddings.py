import hashlib
import math
import re
from typing import List, Optional, Tuple
import numpy as np
from ..config import Settings, get_settings
from ..logging_metrics import get_logger

logger = get_logger("embeddings")

try:
    from sentence_transformers import CrossEncoder, SentenceTransformer
except ImportError:  # pragma: no cover
    SentenceTransformer = None
    CrossEncoder = None


TOKEN_RE = re.compile(r"[a-zA-Z0-9_\u0900-\u097F]+")


class EmbeddingService:
    """
    Configurable embedding service validating model output dimension against EMBEDDING_DIMENSION.
    Supports SentenceTransformers in full ML runtime and deterministic feature hashing for offline/CI runs.
    """

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self.model_name = self.settings.embedding_model_name
        self.dimension = int(self.settings.embedding_dimension)
        self._st_model = None
        self._cross_encoder = None
        self.backend = "deterministic_hash_fallback"

        if SentenceTransformer is not None:
            try:
                model = SentenceTransformer(self.model_name, local_files_only=True)
                actual_dim = int(model.get_sentence_embedding_dimension())
                if actual_dim != self.dimension:
                    raise RuntimeError(
                        f"Configured EMBEDDING_DIMENSION={self.dimension} does not match "
                        f"SentenceTransformer('{self.model_name}') dimension={actual_dim}."
                    )
                self._st_model = model
                self.backend = "sentence_transformers"
            except RuntimeError:
                raise
            except Exception as exc:
                logger.info(
                    "Local SentenceTransformer weights unavailable; using deterministic hash projection",
                    extra={"extra_fields": {"model": self.model_name, "reason": str(exc)}},
                )

        if CrossEncoder is not None:
            try:
                self._cross_encoder = CrossEncoder(self.settings.cross_encoder_model_name, local_files_only=True)
            except Exception:
                self._cross_encoder = None

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        if self._st_model is not None:
            vecs = self._st_model.encode(texts, normalize_embeddings=True)
            out = [v.tolist() for v in vecs]
            if out and len(out[0]) != self.dimension:
                raise RuntimeError(f"Runtime embedding length {len(out[0])} != {self.dimension}")
            return out

        return [self._hash_embed(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self.embed_texts([text])[0]

    def _hash_embed(self, text: str) -> List[float]:
        """Deterministic multilingual word + char 3-gram L2-normalized projection matching self.dimension."""
        vec = np.zeros(self.dimension, dtype=np.float32)
        lowered = str(text or "").lower()
        words = TOKEN_RE.findall(lowered)

        features: List[Tuple[str, float]] = [(f"w:{w}", 1.5) for w in words]
        compact = " ".join(words)
        for i in range(max(0, len(compact) - 2)):
            features.append((f"c:{compact[i:i+3]}", 0.5))

        for feat, weight in features:
            digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "little") % self.dimension
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign * weight

        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        else:
            vec[0] = 1.0
        return vec.tolist()

    def rerank(self, query: str, passages: List[str]) -> List[float]:
        if not passages:
            return []
        if self._cross_encoder is not None:
            pairs = [(query, p) for p in passages]
            raw_scores = self._cross_encoder.predict(pairs)
            # Sigmoid normalization into [0, 1]
            return [float(1.0 / (1.0 + math.exp(-float(s)))) for s in raw_scores]

        q_tokens = set(TOKEN_RE.findall(query.lower()))
        q_vec = np.array(self.embed_query(query), dtype=np.float32)
        p_vecs = np.array(self.embed_texts(passages), dtype=np.float32)
        cos_scores = np.clip(p_vecs @ q_vec, 0.0, 1.0)

        scores: List[float] = []
        for idx, passage in enumerate(passages):
            p_tokens = set(TOKEN_RE.findall(passage.lower()))
            overlap = len(q_tokens & p_tokens) / max(1, len(q_tokens))
            combined = 0.50 * float(cos_scores[idx]) + 0.50 * overlap
            if overlap == 0 and float(cos_scores[idx]) < 0.35:
                combined *= 0.5
            scores.append(round(min(1.0, max(0.0, combined)), 4))
        return scores


_embedder: Optional[EmbeddingService] = None


def get_embedding_service(settings: Optional[Settings] = None) -> EmbeddingService:
    global _embedder
    if _embedder is None or (settings and settings.embedding_dimension != _embedder.dimension):
        _embedder = EmbeddingService(settings or get_settings())
    return _embedder
