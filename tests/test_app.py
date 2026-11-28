import io
import pytest
from docx import Document
from fastapi.testclient import TestClient
from app.main import app
from app.retrieval import chunk_text, rank


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DOC_DB", str(tmp_path / "test.sqlite3"))
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    with TestClient(app) as c:
        yield c


def test_upload_search_delete(client):
    result = client.post("/api/documents", files={"file": ("budget.txt", b"The pilot budget is 12000 euros.", "text/plain")})
    assert result.status_code == 201
    doc_id = result.json()["id"]
    answer = client.post("/api/ask", json={"question": "pilot budget"}).json()
    assert answer["mode"] == "extractive"
    assert "12000" in answer["answer"]
    assert answer["sources"][0]["filename"] == "budget.txt"
    assert client.delete(f"/api/documents/{doc_id}").status_code == 200
    assert client.post("/api/ask", json={"question": "pilot budget"}).json()["mode"] == "no_evidence"


def test_docx(client):
    doc = Document()
    doc.add_paragraph("The workshop takes place in Berlin.")
    buffer = io.BytesIO()
    doc.save(buffer)
    response = client.post("/api/documents", files={"file": ("notes.docx", buffer.getvalue())})
    assert response.status_code == 201
    assert "Berlin" in client.post("/api/ask", json={"question": "workshop"}).json()["answer"]


def test_invalid_file(client):
    response = client.post("/api/documents", files={"file": ("script.exe", b"test")})
    assert response.status_code == 422


def test_demo(client):
    assert client.post("/api/demo").status_code == 201
    assert client.get("/api/documents").json()[0]["chunks"] == 3
    assert "12,000" in client.post("/api/ask", json={"question": "budget"}).json()["answer"]


def test_ranking_and_chunking():
    chunks = [{"id": 1, "text": "orchids grow in warm rooms"}, {"id": 2, "text": "database backups protect records"}]
    assert rank("database backups", chunks)[0]["id"] == 2
    assert rank("unrelated", chunks) == []
    assert len(chunk_text("word " * 300)) == 3
