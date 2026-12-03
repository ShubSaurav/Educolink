import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import joblib
from ..config import Settings, get_settings
from ..db.postgres import DatabaseManager, get_db
from ..memory.adaptive import DEFAULT_BKT_PARAMS, bkt_posterior_update, get_student_learning_profile
from ml.train_ranker import rank_questions_for_student

BASE_DIR = Path(__file__).resolve().parent.parent.parent


class MLInferenceService:
    """
    Serves trained Question Classification models, BKT Day-1 baseline Knowledge Tracing
    (with gated XGBoost/DKT checks), and ZPD Personalized Question Ranking.
    """

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self.artifacts_v1 = Path(self.settings.ml_artifacts_dir) / "v1"
        if not self.artifacts_v1.exists():
            self.artifacts_v1 = BASE_DIR / "ml" / "artifacts" / "v1"

        self.intent_clf = None
        self.subject_clf = None
        self.model_version = "heuristic_fallback_untrained"
        self._load_classifiers()

    def _load_classifiers(self) -> None:
        intent_path = self.artifacts_v1 / "question_intent_classifier.joblib"
        subject_path = self.artifacts_v1 / "question_subject_classifier.joblib"
        if intent_path.exists() and subject_path.exists():
            self.intent_clf = joblib.load(intent_path)
            self.subject_clf = joblib.load(subject_path)
            self.model_version = "sklearn_tfidf_v1"

    def is_loaded(self) -> bool:
        return self.intent_clf is not None and self.subject_clf is not None

    def classify_question(self, text: str) -> Dict[str, Any]:
        if self.intent_clf is not None and self.subject_clf is not None:
            intent_probs = self.intent_clf.predict_proba([text])[0]
            intent_classes = self.intent_clf.classes_
            best_i = int(intent_probs.argmax())
            intent = str(intent_classes[best_i])
            conf_i = float(intent_probs[best_i])

            subj_probs = self.subject_clf.predict_proba([text])[0]
            subj_classes = self.subject_clf.classes_
            best_s = int(subj_probs.argmax())
            subject = str(subj_classes[best_s])

            prob_map = {str(c): round(float(p), 4) for c, p in zip(intent_classes, intent_probs)}
            return {
                "intent": intent,
                "subject": subject,
                "confidence": round(conf_i, 4),
                "model_version": self.model_version,
                "probabilities": prob_map,
            }

        # Deterministic heuristic only if training script has not been executed yet
        lower = text.lower()
        intent = "diagram_explanation" if any(k in lower for k in ["visual", "diagram", "draw"]) else (
            "code_debugging" if any(k in lower for k in ["debug", "bug", "error", "fix"]) else (
                "algorithm_tracing" if any(k in lower for k in ["trace", "dry run", "step"]) else "conceptual_explanation"
            )
        )
        return {
            "intent": intent,
            "subject": "General",
            "confidence": 0.5,
            "model_version": "heuristic_fallback_untrained",
            "probabilities": {intent: 0.5},
        }

    def predict_knowledge(
        self,
        concept_slug: str,
        attempts: int,
        correct_attempts: int,
        hints_used: int,
        db: Optional[DatabaseManager] = None,
    ) -> Dict[str, Any]:
        """Always routes live predictions via BKT baseline until real interaction gate is satisfied."""
        p_known = DEFAULT_BKT_PARAMS["p_init"]
        for i in range(max(0, attempts)):
            obs_correct = i < correct_attempts
            p_known, _ = bkt_posterior_update(p_known, obs_correct, hints_used=1 if (hints_used > 0 and i == attempts - 1) else 0)

        p_next = round(p_known * (1.0 - DEFAULT_BKT_PARAMS["p_slip"]) + (1.0 - p_known) * DEFAULT_BKT_PARAMS["p_guess"], 4)

        real_count = 0
        if db is not None:
            row = db.fetchone(
                "SELECT COUNT(*) AS cnt FROM student_interactions WHERE is_synthetic = %s",
                (False if db.backend_type == "postgres_pgvector" else 0,),
            )
            real_count = int(row["cnt"]) if row else 0

        xgb_status = "active" if real_count >= 2000 else f"gated ({real_count}/2000 real interactions)"
        dkt_status = "active" if real_count >= 10000 else f"gated ({real_count}/10000 real interactions)"

        return {
            "concept_slug": concept_slug,
            "bkt_mastery": round(p_known, 4),
            "p_next_correct": p_next,
            "active_model": "bkt_baseline",
            "gated_models_status": {"bkt_baseline": "active", "xgboost": xgb_status, "dkt_pytorch": dkt_status},
        }

    def recommend_for_student(self, student_id: str, top_k: int = 5, db: Optional[DatabaseManager] = None) -> Dict[str, Any]:
        db = db or get_db()
        profile = get_student_learning_profile(student_id, db=db)
        mastery_by_slug = {c["slug"]: c["bkt_mastery"] for c in profile["concept_mastery"]}
        weak_slugs = {c["slug"] for c in profile["weak_areas"]}

        bank_path = BASE_DIR / "ml" / "data" / "question_bank.json"
        if not bank_path.exists():
            from ml.prepare_datasets import build_curated_question_bank
            build_curated_question_bank()

        bank = json.loads(bank_path.read_text(encoding="utf-8"))
        recs = rank_questions_for_student(bank, mastery_by_slug, weak_slugs, top_k=top_k)
        return {
            "student_id": student_id,
            "weak_concepts": profile["weak_areas"],
            "recommendations": recs,
            "ranker_version": "zpd_prerequisite_spaced_repetition_v1",
        }


_ml_service: Optional[MLInferenceService] = None


def get_ml_service() -> MLInferenceService:
    global _ml_service
    if _ml_service is None:
        _ml_service = MLInferenceService()
    return _ml_service
