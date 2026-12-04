from uuid import UUID

from pydantic import BaseModel, Field


class Source(BaseModel):
    filename: str
    document_id: str
    chunk_index: int
    score: float
    excerpt: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    document_ids: list[UUID] | None = None


class ChatResponse(BaseModel):
    answer: str
    sources: list[Source]
