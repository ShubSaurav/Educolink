import pytest
from app.config import Settings
from app.db.postgres import DatabaseManager, parse_pgvector_dimension


def test_parse_pgvector_dimension():
    assert parse_pgvector_dimension("vector(384)") == 384
    assert parse_pgvector_dimension("vector(1024)") == 1024
    assert parse_pgvector_dimension("text") is None


def test_embedding_dimension_mismatch_fails_loudly(tmp_path):
    db_file = str(tmp_path / "dim_test.db")
    DatabaseManager(Settings(app_env="test", ai_tutor_storage_mode="sqlite_dev", database_url="", sqlite_dev_path=db_file, embedding_dimension=384))

    with pytest.raises(RuntimeError, match="Embedding dimension mismatch"):
        DatabaseManager(Settings(app_env="test", ai_tutor_storage_mode="sqlite_dev", database_url="", sqlite_dev_path=db_file, embedding_dimension=768))
