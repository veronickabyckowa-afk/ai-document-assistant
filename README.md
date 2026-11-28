# Papertrail — AI Document Assistant

A local document question-answering portfolio project. Upload PDF, DOCX or TXT files, retrieve relevant passages and inspect their sources. An optional OpenAI-compatible language model generates answers grounded in the retrieved text.

## Interactive demo

[Open the browser demo](https://veronickabyckowa-afk.github.io/ai-document-assistant/) (available after GitHub Pages is enabled). This separate static version supports local text extraction and BM25 retrieval, without a backend or LLM generation. PDF and DOCX parsers are loaded from a CDN. Uploaded data is held in browser memory until reload; use non-sensitive samples.

## Features
- PDF page extraction, DOCX paragraph extraction and UTF-8 text ingestion.
- Local document library with persistent SQLite storage.
- Overlapping text chunks and BM25 keyword retrieval.
- Source citations with page/paragraph information.
- Extractive fallback that works without network access or credentials.
- Optional LLM synthesis, configured server-side.
- File size limits and API tests.

## Start

```bash
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://localhost:8000. Load the synthetic example to try the workflow without uploading a file.

Docker: `docker compose up --build`.

## Optional generation

By default, the assistant returns the most relevant excerpts instead of inventing a generated response. To enable synthesis, set these server-side environment variables before starting the application:

- `LLM_BASE_URL`: OpenAI-compatible API base URL (e.g. https://api.openai.com/v1)
- `LLM_API_KEY`: your API key
- `LLM_MODEL`: model identifier supported by your provider

When configured, the question and retrieved excerpts are sent to the chosen provider. Do not upload sensitive documents unless you are authorized to send them there. Never commit credentials.

## Architecture

```mermaid
flowchart LR
    File --> Extract[Text extraction]
    Extract --> Chunk[Chunking]
    Chunk --> DB[(SQLite)]
    Question --> Search[BM25 retrieval]
    DB --> Search
    Search --> Context[Ranked evidence]
    Context --> Answer[Extractive or LLM answer]
    Context --> Sources[Source cards]
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/documents | Upload and index a document |
| GET | /api/documents | List the document library |
| DELETE | /api/documents/{id} | Remove document and chunks |
| POST | /api/ask | Search and answer with citations |
| POST | /api/demo | Add a synthetic demo document |

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```

## Limitations

This AI-assisted portfolio demo is single-user and local-first, not a production service. BM25 is lexical retrieval, not embedding-based semantic search. It does not OCR scanned PDFs, extract DOCX tables, or guarantee that generated claims are correct. Verify the displayed passages. External generation is optional and may fail if the provider is unavailable. Before public deployment, add authentication, per-user storage, rate limits and stronger file isolation. Embedding retrieval and a citation-verification layer are future improvements.

MIT licensed.
