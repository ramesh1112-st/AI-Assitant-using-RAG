from uuid import UUID

from psycopg.types.json import Jsonb

from app.db import connection


def save_document(document_id: UUID, filename: str, content_type: str, size: int, chunks: list[str], vectors: list[list[float]]) -> None:
    with connection() as conn:
        with conn.transaction():
            conn.execute("INSERT INTO documents(id, filename, content_type, size_bytes, chunk_count) VALUES (%s,%s,%s,%s,%s)", (document_id, filename, content_type, size, len(chunks)))
            conn.executemany(
                "INSERT INTO document_chunks(document_id, chunk_index, content, embedding, metadata) VALUES (%s,%s,%s,%s,%s)",
                [(document_id, i, chunk, vector, Jsonb({"filename": filename, "chunk_index": i})) for i, (chunk, vector) in enumerate(zip(chunks, vectors))],
            )
        conn.commit()


def list_documents() -> list[dict]:
    with connection() as conn:
        rows = conn.execute("SELECT id, filename, content_type, size_bytes, chunk_count, created_at FROM documents ORDER BY created_at DESC").fetchall()
    return [dict(zip(("id", "filename", "content_type", "size_bytes", "chunk_count", "created_at"), row)) for row in rows]


def delete_document(document_id: UUID) -> bool:
    with connection() as conn:
        cur = conn.execute("DELETE FROM documents WHERE id = %s", (document_id,))
        conn.commit()
        return cur.rowcount > 0


def search(vector: list[float], limit: int, document_ids: list[UUID] | None = None) -> list[dict]:
    with connection() as conn:
        if document_ids:
            rows = conn.execute("""
                SELECT c.content, c.document_id, d.filename, c.chunk_index, 1 - (c.embedding <=> %s) AS score
                FROM document_chunks c JOIN documents d ON d.id=c.document_id
                WHERE c.document_id = ANY(%s) ORDER BY c.embedding <=> %s LIMIT %s
            """, (vector, document_ids, vector, limit)).fetchall()
        else:
            rows = conn.execute("""
                SELECT c.content, c.document_id, d.filename, c.chunk_index, 1 - (c.embedding <=> %s) AS score
                FROM document_chunks c JOIN documents d ON d.id=c.document_id
                ORDER BY c.embedding <=> %s LIMIT %s
            """, (vector, vector, limit)).fetchall()
    return [dict(zip(("content", "document_id", "filename", "chunk_index", "score"), row)) for row in rows]
