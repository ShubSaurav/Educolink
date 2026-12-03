"""Unified reproducible ML training and evaluation runner."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.prepare_datasets import build_curated_question_bank, build_question_classification_dataset, build_synthetic_kt_benchmark
from ml.train_classifier import run_training
from ml.train_knowledge_tracing import run_kt_training
from ml.train_ranker import evaluate_ranker


def run_all() -> dict:
    ds_q = build_question_classification_dataset()
    ds_kt = build_synthetic_kt_benchmark()
    qb = build_curated_question_bank()
    clf = run_training()
    kt = run_kt_training()
    rk = evaluate_ranker()

    summary = {
        "datasets": {"question_corpus": ds_q, "kt_benchmark": ds_kt, "question_bank_size": qb},
        "question_classifier": {
            "intent_model": clf["intent_model"]["selected_model"],
            "intent_macro_f1": clf["intent_model"]["test_metrics"]["macro_f1"],
            "intent_accuracy": clf["intent_model"]["test_metrics"]["accuracy"],
            "subject_model": clf["subject_model"]["selected_model"],
            "subject_macro_f1": clf["subject_model"]["test_metrics"]["macro_f1"],
            "subject_accuracy": clf["subject_model"]["test_metrics"]["accuracy"],
        },
        "knowledge_tracing": {
            "active_production_model": kt["active_production_model"],
            "gated_status": kt["gated_status"],
            "bkt_test_metrics": kt["bkt_test_metrics"],
            "xgboost_test_metrics": kt["xgboost_test_metrics"],
        },
        "question_ranker": rk,
    }
    out_path = ROOT / "ml" / "artifacts" / "v1" / "summary_report.json"
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


if __name__ == "__main__":
    print(json.dumps(run_all(), indent=2))
