from fastapi.testclient import TestClient
from app.config import get_settings
from app.main import app
from app.memory.service import create_memory_item, list_memory_items, retrieve_related_memories
from app.rag.ingestion import create_document_record, process_document_ingestion
from app.rag.retriever import HybridRAGRetriever


def test_student_private_document_and_memory_isolation(isolated_db):
    # Student A uploads private note
    secret_a = b"Student A secret mnemonic: XYZ_ALPHA_PRIVATE_NOTE on AVL Rotations."
    doc_a = create_document_record("private", "student_A", "Student A AVL Notes", "DSA", "avl_a.txt", secret_a, "text/plain", db=isolated_db)
    process_document_ingestion(doc_a["id"], secret_a, "text/plain", "DSA", "private", "student_A", db=isolated_db)

    # Student A private memory
    create_memory_item("student_A", "doubt", "DSA", "Student A confused on LL rotation XYZ_ALPHA", db=isolated_db)

    # Student B queries RAG & Memory -> MUST get 0 private items from Student A
    retriever = HybridRAGRetriever(db=isolated_db)
    rag_b = retriever.retrieve("XYZ_ALPHA_PRIVATE_NOTE AVL Rotations", student_id="student_B", top_k=5)
    assert all(c["owner_id"] != "student_A" for c in rag_b["chunks"])
    assert all("XYZ_ALPHA_PRIVATE_NOTE" not in c["content"] for c in rag_b["chunks"])

    mem_b = retrieve_related_memories("student_B", "LL rotation XYZ_ALPHA", db=isolated_db)
    assert mem_b == []
    assert list_memory_items("student_B", db=isolated_db) == []

    # Shared KB remains accessible to Student B
    shared_b = retriever.retrieve("Binary Search O(log n)", student_id="student_B", top_k=3)
    assert any(c["scope"] == "shared" for c in shared_b["chunks"])


def test_http_endpoint_isolation(isolated_db):
    settings = get_settings()
    client = TestClient(app)
    hdr_a = {"X-Internal-Secret": settings.ai_tutor_internal_secret, "X-Student-Id": "stu_A"}
    hdr_b = {"X-Internal-Secret": settings.ai_tutor_internal_secret, "X-Student-Id": "stu_B"}

    res = client.post("/tutor/sessions", json={"title": "A Private Session", "subject": "DSA"}, headers=hdr_a)
    assert res.status_code == 200
    sid_a = res.json()["session"]["id"]

    # Student B cannot read or delete Student A's session
    assert client.get(f"/tutor/sessions/{sid_a}", headers=hdr_b).status_code == 404
    assert client.delete(f"/tutor/sessions/{sid_a}", headers=hdr_b).status_code == 404
