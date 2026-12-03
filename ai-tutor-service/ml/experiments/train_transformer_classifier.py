"""
Optional Advanced Transformer Experiment: Multilingual DistilBERT / IndicBERT Question Classifier.
Requires `requirements-experiments.txt` (torch, transformers, datasets).
"""
import argparse
import json

try:
    import transformers
except ImportError:
    transformers = None


def main():
    parser = argparse.ArgumentParser(description="Optional Transformer classifier experiment")
    parser.add_argument("--base-model", default="distilbert-base-multilingual-cased")
    args = parser.parse_args()

    if transformers is None:
        print(json.dumps({"status": "skipped", "reason": "Install transformers & torch via requirements-experiments.txt to run fine-tuning."}))
        return

    print(json.dumps({"status": "ready_for_gpu_training", "base_model": args.base_model, "dataset": "ml/data/questions_train.jsonl"}))


if __name__ == "__main__":
    main()
