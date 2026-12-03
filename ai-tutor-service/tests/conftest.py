import sys
from pathlib import Path
import pytest

SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))


@pytest.fixture()
def isolated_db(tmp_path):
    from app.db.postgres import reset_db_for_tests
    from app.rag.knowledge_graph import seed_concept_graph
    from app.rag.seed_shared_kb import seed_shared_knowledge_base

    db_file = str(tmp_path / "test_ai_tutor.db")
    db = reset_db_for_tests(db_file, embedding_dim=384)
    seed_concept_graph(db=db)
    seed_shared_knowledge_base(db=db)
    return db
