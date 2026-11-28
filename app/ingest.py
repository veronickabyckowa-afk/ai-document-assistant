import io
import zipfile
from pathlib import Path
from docx import Document
from pypdf import PdfReader

MAX_BYTES = 8 * 1024 * 1024
MAX_TEXT = 500_000


def extract(filename, data):
    if not data or len(data) > MAX_BYTES:
        raise ValueError("File must be between 1 byte and 8 MB.")
    suffix = Path(filename).suffix.lower()
    if suffix == ".txt":
        parts = [("Text", data.decode("utf-8-sig"))]
    elif suffix == ".pdf":
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise ValueError("Encrypted PDFs are not supported.")
        if len(reader.pages) > 100:
            raise ValueError("PDF limit is 100 pages.")
        parts = [(f"Page {i + 1}", page.extract_text() or "")
                 for i, page in enumerate(reader.pages)]
    elif suffix == ".docx":
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if len(archive.infolist()) > 1000 or sum(x.file_size for x in archive.infolist()) > 40 * MAX_BYTES:
                raise ValueError("DOCX archive is too large.")
        doc = Document(io.BytesIO(data))
        parts = []
        # Group paragraphs so retrieval retains useful local context.
        for i in range(0, len(doc.paragraphs), 8):
            group = doc.paragraphs[i:i + 8]
            parts.append((f"Paragraphs {i + 1}–{i + len(group)}",
                          "\n".join(p.text for p in group)))
    else:
        raise ValueError("Supported formats: PDF, DOCX and UTF-8 TXT.")
    parts = [(label, text.strip()) for label, text in parts if text.strip()]
    if not parts:
        raise ValueError("No readable text found. Scanned PDFs require OCR.")
    if sum(len(text) for _, text in parts) > MAX_TEXT:
        raise ValueError("Document contains too much text.")
    return parts
