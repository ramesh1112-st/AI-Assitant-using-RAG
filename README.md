# Insight BI — RAG Business Intelligence Assistant

A document-grounded business intelligence assistant built with React, FastAPI, PostgreSQL/PGVector, Sentence Transformers, LangChain, and Groq.

## Architecture

```text
React + Axios (Vite, port 5173)
       │ REST / multipart uploads
FastAPI (port 8000)
       ├── PDF/DOCX/TXT/CSV extraction → cleaning → overlapping chunks
       ├── Sentence Transformers all-MiniLM-L6-v2 (384-d embeddings)
       ├── PostgreSQL + pgvector (HNSW cosine index, document metadata)
       └── cosine retrieval → score threshold → LangChain ChatGroq → sourced answer
```

```text
backend/app/
  api/routes.py           HTTP endpoints and request validation
  core/config.py          Environment-backed settings
  services/documents.py   Extraction, cleaning and chunking
  services/embeddings.py  Sentence Transformer model interface
  services/vector_store.py PostgreSQL document/chunk CRUD and vector search
  services/rag.py         Context assembly and Groq answer generation
  db.py                   Connection and schema/index initialization
  main.py                 FastAPI app, CORS, lifespan and health endpoint
frontend/src/
  App.jsx                 Dashboard, upload and session chat UI
  api.js                  Axios API client
  styles.css              Responsive Tailwind-enabled dashboard styles
```

## Requirements and setup

- Docker Desktop (or Docker Engine) with Compose
- Python 3.11+ and Node.js 20+
- A Groq API key for question answering

1. Start PGVector from the repository root:

   ```sh
   docker compose up -d db
   ```

2. Configure the backend:

   ```sh
   cd backend
   python -m venv .venv
   # Windows PowerShell: .venv\Scripts\Activate.ps1
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   Copy-Item .env.example .env   # PowerShell; set GROQ_API_KEY in .env
   # macOS/Linux: cp .env.example .env
   uvicorn app.main:app --reload
   ```

   The embedding model downloads on first use. The API initializes its tables and HNSW index at startup. Configure chunk sizes, overlap, retrieval count, threshold, model, upload size and CORS through environment variables.

3. Start the frontend in a second terminal:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

   Open http://localhost:5173. Set `VITE_API_URL` if the API is not at `http://localhost:8000`.

## API

Interactive OpenAPI docs: http://localhost:8000/docs

| Method | Path | Purpose |
|---|---|---|
| POST | `/documents/upload` | Multipart upload of PDF, DOCX, TXT or CSV |
| GET | `/documents` | List stored documents and chunk counts |
| DELETE | `/documents/{document_id}` | Delete document and cascade-delete its vectors |
| POST | `/chat` | Ask a question; optional `document_ids` filters retrieval |
| GET | `/health` | API and database status |

Example chat request: `{"question":"What changed in revenue?","document_ids":null}`. The response includes an answer and source file/chunk references with cosine similarity scores. The chat history is held in browser memory for the current page session.

## Evaluation and tests

Run the deterministic ingestion/chunking unit tests from `backend/` with `pytest`. A live evaluation is available with `python evaluate.py path/to/evaluation.json`; provide a JSON array of cases with `question`, `relevant_document_ids` (UUID strings), and `reference_answer`. It reports macro document-level retrieval precision/recall and a 1–5 Groq judge relevance score. The judge score is a model-based estimate, not human review. No score is claimed here because no labeled dataset, live database, or Groq key was supplied.

The retrieval score is cosine similarity (`1 - cosine_distance`); `SIMILARITY_THRESHOLD` filters low-scoring chunks before generation. Health checks do not make an LLM call. Keep `.env` and API secrets out of version control.
