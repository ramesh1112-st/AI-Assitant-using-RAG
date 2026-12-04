from uuid import UUID, uuid4

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.core.config import get_settings
from app.schemas import ChatRequest, ChatResponse
from app.services.documents import chunk_text, extract_text
from app.services.embeddings import embed_documents
from app.services.rag import answer_question
from app.services.vector_store import delete_document, list_documents, save_document

router = APIRouter()


@router.post("/documents/upload", status_code=201)
async def upload_document(file: UploadFile = File(...)):
    settings = get_settings()
    data = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"File exceeds {settings.max_upload_mb} MB limit")
    try:
        text = extract_text(file.filename or "", data)
        chunks = chunk_text(text, settings.chunk_size, settings.chunk_overlap)
        vectors = embed_documents(chunks)
        document_id = uuid4()
        save_document(document_id, file.filename or "upload", file.content_type or "application/octet-stream", len(data), chunks, vectors)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    except Exception as exc:
        raise HTTPException(503, f"Document ingestion failed: {exc}") from exc
    return {"id": str(document_id), "filename": file.filename, "chunk_count": len(chunks), "size_bytes": len(data)}


@router.get("/documents")
def documents():
    try:
        return list_documents()
    except Exception as exc:
        raise HTTPException(503, "Document store is unavailable") from exc


@router.delete("/documents/{document_id}", status_code=204)
def remove_document(document_id: UUID):
    try:
        if not delete_document(document_id):
            raise HTTPException(404, "Document not found")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(503, "Document store is unavailable") from exc


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    try:
        return answer_question(request.question.strip(), request.document_ids)
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from exc
    except Exception as exc:
        raise HTTPException(503, f"Answer generation failed: {exc}") from exc
