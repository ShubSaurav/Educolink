# EducoLink AI Tutor — ML Model Training & Evaluation Guide

> **Transparency Principle:** External LLM APIs (Gemini, OpenAI, etc.) are **inference providers** and are never claimed as trained by this project. Only classical ML models and explicitly executed training runs below produce saved artifacts under `ai-tutor-service/ml/artifacts/v1/`.

---

## 1. Datasets, Provenance & Quality Checks (`ml/prepare_datasets.py`)

1. **Question Classification Corpus (`ml/data/questions_dataset.jsonl`)**
   - **Provenance & License:** Project-authored curated English + Hinglish STEM Q&A prompt seed (`source = 'curated_seed'`), balanced across **8 intent categories** and **7 subjects** (DSA, Programming, OOP, DBMS, OS, Computer Networks, Mathematics).
   - **Splits:** Stratified `70%` train (`1,176`) / `15%` val (`252`) / `15%` test (`253`), total `1,681` unique rows.
   - **Quality Checks:** PII regex scrubbing, word-count bounds (`3..256`), exact deduplication, minimum per-class support `>= 50`, and cross-split overlap assertion.

2. **Knowledge Tracing Benchmark (`ml/data/kt_interactions_benchmark.csv`)**
   - **Provenance:** `3,000` sequential records across `120` students explicitly tagged **`is_synthetic = True`** (`synthetic_bootstrap_for_model_comparison`). Never reported as real student telemetry.
   - **Quality Checks:** `GroupShuffleSplit` by `student_id` (zero student leakage between train/test), non-negative `time_spent_sec`, outlier cap (`<= 1800s`), monotonic `timestamp_idx`.

3. **Curated Practice Question Bank (`ml/data/question_bank.json`)**
   - `17` multi-difficulty (`1..5`) practice exercises mapped directly to `concept_nodes` slugs.

---

## 2. Reproducible Training & Evaluation Commands

Run the complete pipeline from the repository root:

```bash
# Step 1: Prepare & validate datasets (train/val/test splits)
ai-tutor-service/.venv/bin/python ai-tutor-service/ml/prepare_datasets.py

# Step 2: Train Question Classifier (TF-IDF + LogisticRegression vs LinearSVC)
ai-tutor-service/.venv/bin/python ai-tutor-service/ml/train_classifier.py

# Step 3: Evaluate Knowledge Tracing (BKT Baseline vs Boosted Tree + Gating Check)
ai-tutor-service/.venv/bin/python ai-tutor-service/ml/train_knowledge_tracing.py

# Step 4: Evaluate Personalized ZPD Question Ranker
ai-tutor-service/.venv/bin/python ai-tutor-service/ml/train_ranker.py

# Or run all steps + generate summary_report.json:
ai-tutor-service/.venv/bin/python ai-tutor-service/ml/evaluate_models.py

# Step 5: Run Multilingual Hybrid RAG Evaluation (Recall@5, MRR, nDCG@5):
ai-tutor-service/.venv/bin/python -m app.evaluation.eval_rag
```

---

## 3. Observed Evaluation Metrics (`ml/artifacts/v1/summary_report.json`)

### Model 1: Question Intent & Subject Classifier
- **Models Compared:** `TF-IDF (word 1-2 + char_wb 3-5) + LogisticRegression` vs `CalibratedClassifierCV(LinearSVC)`
- **Selected Model:** `tfidf_logistic_regression`
- **Observed Test Metrics (on curated held-out test split, n=253):**
  - Intent Accuracy: `1.0` | Intent Macro F1: `1.0`
  - Subject Accuracy: `1.0` | Subject Macro F1: `1.0`
  - *Note:* Curated seed templates yield high separability; adding noisy real student logs into `ml/data/` and re-running `train_classifier.py` is recommended before broad deployment.

### Model 2: Student Knowledge Tracing (Day-1 BKT + Gated XGBoost / DKT)
- **Active Production Model:** `bkt_baseline`
- **Observed Metrics (on `3,000`-row synthetic student-disjoint benchmark):**
  - **BKT Baseline:** ROC-AUC `0.6346` | PR-AUC `0.6523` | Log Loss `0.6855` | RMSE `0.4956` | Accuracy `0.5883`
  - **Boosted Tree Benchmark (`HistGradientBoosting` / `XGBoost` when `libomp` present):** ROC-AUC `0.7261` | PR-AUC `0.7341` | Log Loss `0.6133` | RMSE `0.4598` | Accuracy `0.6667`
- **Activation Gate:** `xgboost` remains **`gated_insufficient_real_data`** (`current = 0/2000` real interactions, `0/50` real students); `dkt_pytorch` remains **`gated_research_experiment`** (`>= 10,000` real sequential logs).

### Model 3: Personalized Question Ranker (`zpd_prerequisite_spaced_repetition_v1`)
- **Observed Evaluation Metrics (`K = 5`):**
  - Precision@5: `0.3` | Recall@5: `0.9167` | MAP@5: `0.9167` | nDCG@5: `0.9413`
- **XGBoost Ranker Gate:** Gated until `>= 1,500` ranked impression-outcome pairs across `>= 40` students.

### Optional Advanced Research Scripts
- `ml/experiments/train_dkt_pytorch.py` (PyTorch LSTM DKT)
- `ml/experiments/train_transformer_classifier.py` (DistilBERT Multilingual fine-tuning)
