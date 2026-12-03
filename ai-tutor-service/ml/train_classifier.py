"""
Reproducible Question Classification Model Training & Comparison Script.
Compares:
  - TF-IDF (word + char_wb n-grams) + LogisticRegression
  - TF-IDF (word + char_wb n-grams) + CalibratedClassifierCV(LinearSVC)
Saves versioned model artifacts, classification reports, and confusion matrices under ml/artifacts/v1/.
"""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Tuple
import joblib
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

ML_DIR = Path(__file__).resolve().parent
DATA_DIR = ML_DIR / "data"
ARTIFACTS_DIR = ML_DIR / "artifacts" / "v1"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)


def make_tfidf_pipeline(clf: Any) -> Pipeline:
    features = FeatureUnion([
        ("word_ngram", TfidfVectorizer(ngram_range=(1, 2), max_features=12000, sublinear_tf=True)),
        ("char_ngram", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=12000, sublinear_tf=True)),
    ])
    return Pipeline([("features", features), ("clf", clf)])


def evaluate_model(model: Pipeline, X_test: pd.Series, y_test: pd.Series) -> Dict[str, Any]:
    preds = model.predict(X_test)
    labels = sorted(y_test.unique().tolist())
    return {
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "macro_precision": round(float(precision_score(y_test, preds, average="macro", zero_division=0)), 4),
        "macro_recall": round(float(recall_score(y_test, preds, average="macro", zero_division=0)), 4),
        "macro_f1": round(float(f1_score(y_test, preds, average="macro", zero_division=0)), 4),
        "weighted_f1": round(float(f1_score(y_test, preds, average="weighted", zero_division=0)), 4),
        "labels": labels,
        "confusion_matrix": confusion_matrix(y_test, preds, labels=labels).tolist(),
        "classification_report": classification_report(y_test, preds, output_dict=True, zero_division=0),
    }


def train_and_compare_target(train_df: pd.DataFrame, val_df: pd.DataFrame, test_df: pd.DataFrame, target_col: str) -> Tuple[Pipeline, Dict[str, Any]]:
    candidates = {
        "tfidf_logistic_regression": make_tfidf_pipeline(LogisticRegression(max_iter=1500, C=2.0, random_state=42)),
        "tfidf_linear_svc_calibrated": make_tfidf_pipeline(CalibratedClassifierCV(LinearSVC(C=1.0, random_state=42), cv=3)),
    }

    val_results: Dict[str, float] = {}
    trained: Dict[str, Pipeline] = {}
    for name, pipe in candidates.items():
        pipe.fit(train_df["text"], train_df[target_col])
        val_preds = pipe.predict(val_df["text"])
        val_f1 = float(f1_score(val_df[target_col], val_preds, average="macro", zero_division=0))
        val_results[name] = round(val_f1, 4)
        trained[name] = pipe

    best_name = max(val_results, key=lambda k: val_results[k])
    best_model = trained[best_name]
    test_metrics = evaluate_model(best_model, test_df["text"], test_df[target_col])

    # Also compute baseline metrics on test for explicit model comparison
    comparison = {}
    for name, pipe in trained.items():
        m = evaluate_model(pipe, test_df["text"], test_df[target_col])
        comparison[name] = {"val_macro_f1": val_results[name], "test_accuracy": m["accuracy"], "test_macro_f1": m["macro_f1"]}

    report = {
        "target": target_col,
        "selected_model": best_name,
        "comparison": comparison,
        "test_metrics": test_metrics,
    }
    return best_model, report


def run_training() -> Dict[str, Any]:
    if not (DATA_DIR / "questions_train.jsonl").exists():
        from ml.prepare_datasets import build_question_classification_dataset
        build_question_classification_dataset()

    train_df = pd.read_json(DATA_DIR / "questions_train.jsonl", lines=True)
    val_df = pd.read_json(DATA_DIR / "questions_val.jsonl", lines=True)
    test_df = pd.read_json(DATA_DIR / "questions_test.jsonl", lines=True)

    intent_model, intent_report = train_and_compare_target(train_df, val_df, test_df, "intent")
    subject_model, subject_report = train_and_compare_target(train_df, val_df, test_df, "subject")

    joblib.dump(intent_model, ARTIFACTS_DIR / "question_intent_classifier.joblib")
    joblib.dump(subject_model, ARTIFACTS_DIR / "question_subject_classifier.joblib")

    dataset_hash = hashlib.sha256((DATA_DIR / "questions_dataset.jsonl").read_bytes()).hexdigest()[:16]
    manifest = {
        "version_tag": "v1.0.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_source": "curated_seed (EN+Hinglish academic questions)",
        "dataset_hash": dataset_hash,
        "splits": {"train": len(train_df), "val": len(val_df), "test": len(test_df)},
        "intent_model": intent_report,
        "subject_model": subject_report,
    }
    (ARTIFACTS_DIR / "classifier_report.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    res = run_training()
    print(json.dumps({
        "version": res["version_tag"],
        "intent_selected": res["intent_model"]["selected_model"],
        "intent_test_f1": res["intent_model"]["test_metrics"]["macro_f1"],
        "subject_selected": res["subject_model"]["selected_model"],
        "subject_test_f1": res["subject_model"]["test_metrics"]["macro_f1"],
    }, indent=2))
