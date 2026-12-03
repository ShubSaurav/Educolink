"""
Knowledge Tracing Training & Evaluation Script: Bayesian Knowledge Tracing (BKT) vs XGBoost.
Enforces:
  - Strict student-disjoint GroupShuffleSplit (zero student leakage across train/val/test)
  - BKT active as Day-1 baseline
  - Gated activation check for XGBoost (requires >=2,000 real student interactions across >=50 distinct students
    AND >=+0.02 ROC-AUC gain over BKT on held-out student test data)
"""
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import accuracy_score, average_precision_score, log_loss, roc_auc_score, root_mean_squared_error
from sklearn.model_selection import GroupShuffleSplit

try:
    import xgboost as xgb
except Exception:  # XGBoostError if libomp.dylib is missing on macOS
    xgb = None

from app.memory.adaptive import DEFAULT_BKT_PARAMS, bkt_posterior_update

ML_DIR = Path(__file__).resolve().parent
DATA_DIR = ML_DIR / "data"
ARTIFACTS_DIR = ML_DIR / "artifacts" / "v1"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

FEATURE_COLS = [
    "attempt_idx",
    "difficulty",
    "hints_used",
    "time_spent_sec",
    "prev_accuracy",
    "streak",
    "days_since_last",
    "prereq_mastery",
]

XGBOOST_MIN_REAL_SAMPLES = 2000
XGBOOST_MIN_REAL_STUDENTS = 50
XGBOOST_MIN_AUC_GAIN = 0.02


def evaluate_bkt_on_split(df: pd.DataFrame) -> Dict[str, Any]:
    y_true: List[int] = []
    y_prob: List[float] = []

    state: Dict[tuple[str, str], float] = {}
    ordered = df.sort_values(["student_id", "timestamp_idx"])

    for _, row in ordered.iterrows():
        key = (str(row["student_id"]), str(row["concept_slug"]))
        p_known = state.get(key, DEFAULT_BKT_PARAMS["p_init"])
        p_pred = p_known * (1.0 - DEFAULT_BKT_PARAMS["p_slip"]) + (1.0 - p_known) * DEFAULT_BKT_PARAMS["p_guess"]
        y_true.append(int(row["is_correct"]))
        y_prob.append(float(min(0.999, max(0.001, p_pred))))

        new_known, _ = bkt_posterior_update(p_known, bool(row["is_correct"]), hints_used=int(row["hints_used"]))
        state[key] = new_known

    return {
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "log_loss": round(float(log_loss(y_true, y_prob)), 4),
        "rmse": round(float(root_mean_squared_error(y_true, y_prob)), 4),
        "accuracy": round(float(accuracy_score(y_true, [1 if p >= 0.5 else 0 for p in y_prob])), 4),
    }


def run_kt_training(csv_path: Path | None = None) -> Dict[str, Any]:
    path = csv_path or (DATA_DIR / "kt_interactions_benchmark.csv")
    if not path.exists():
        from ml.prepare_datasets import build_synthetic_kt_benchmark
        build_synthetic_kt_benchmark()

    df = pd.read_csv(path)
    gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    train_idx, test_idx = next(gss.split(df, df["is_correct"], groups=df["student_id"]))
    train_df = df.iloc[train_idx].reset_index(drop=True)
    test_df = df.iloc[test_idx].reset_index(drop=True)

    # Assert zero student overlap between train and test
    assert not (set(train_df["student_id"]) & set(test_df["student_id"])), "Student leakage detected!"

    bkt_metrics = evaluate_bkt_on_split(test_df)

    if xgb is not None:
        gbdt_algo = "xgboost_classifier"
        gbdt_model = xgb.XGBClassifier(
            n_estimators=120,
            max_depth=4,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=42,
        )
    else:
        gbdt_algo = "sklearn_hist_gradient_boosting_mac_fallback"
        gbdt_model = HistGradientBoostingClassifier(
            max_iter=120,
            max_depth=4,
            learning_rate=0.08,
            random_state=42,
        )

    gbdt_model.fit(train_df[FEATURE_COLS], train_df["is_correct"])
    xgb_probs = gbdt_model.predict_proba(test_df[FEATURE_COLS])[:, 1]
    xgb_metrics = {
        "roc_auc": round(float(roc_auc_score(test_df["is_correct"], xgb_probs)), 4),
        "pr_auc": round(float(average_precision_score(test_df["is_correct"], xgb_probs)), 4),
        "log_loss": round(float(log_loss(test_df["is_correct"], xgb_probs)), 4),
        "rmse": round(float(root_mean_squared_error(test_df["is_correct"], xgb_probs)), 4),
        "accuracy": round(float(accuracy_score(test_df["is_correct"], (xgb_probs >= 0.5).astype(int))), 4),
    }

    real_df = df[df["is_synthetic"] == False] if "is_synthetic" in df.columns else pd.DataFrame()
    real_count = len(real_df)
    real_students = int(real_df["student_id"].nunique()) if real_count > 0 else 0
    auc_gain = xgb_metrics["roc_auc"] - bkt_metrics["roc_auc"]

    xgb_eligible = (
        real_count >= XGBOOST_MIN_REAL_SAMPLES
        and real_students >= XGBOOST_MIN_REAL_STUDENTS
        and auc_gain >= XGBOOST_MIN_AUC_GAIN
    )

    joblib.dump(gbdt_model, ARTIFACTS_DIR / "kt_xgboost_benchmark.joblib")

    report = {
        "version_tag": "v1.0.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "gbdt_algorithm_used": gbdt_algo,
        "dataset_contains_only_synthetic_for_benchmark": bool(real_count == 0),
        "real_sample_count": real_count,
        "real_student_count": real_students,
        "active_production_model": "xgboost_v1" if xgb_eligible else "bkt_baseline",
        "gated_status": {
            "bkt_baseline": "active",
            "xgboost": "active" if xgb_eligible else f"gated_insufficient_real_data (need >= {XGBOOST_MIN_REAL_SAMPLES} real interactions & >= {XGBOOST_MIN_REAL_STUDENTS} real students; current={real_count}/{real_students})",
            "dkt_pytorch": "gated_research_experiment (need >= 10000 sequential real interactions)",
        },
        "bkt_test_metrics": bkt_metrics,
        "xgboost_test_metrics": xgb_metrics,
        "feature_columns": FEATURE_COLS,
    }
    (ARTIFACTS_DIR / "kt_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    print(json.dumps(run_kt_training(), indent=2))
