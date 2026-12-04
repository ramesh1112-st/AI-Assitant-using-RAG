from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from app.core.config import get_settings
from app.services.embeddings import embed_query
from app.services.vector_store import search


def answer_question(question: str, document_ids=None) -> dict:
    settings = get_settings()
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY is not configured")
    hits = search(embed_query(question), settings.retrieval_top_k, document_ids)
    relevant = [hit for hit in hits if float(hit["score"]) >= settings.similarity_threshold]
    if not relevant:
        return {"answer": "I couldn't find relevant information in the uploaded documents to answer that.", "sources": []}
    context = "\n\n".join(f"[Source {i}: {hit['filename']}, chunk {hit['chunk_index']}]\n{hit['content']}" for i, hit in enumerate(relevant, 1))
    llm = ChatGroq(model=settings.groq_model, api_key=settings.groq_api_key, temperature=0)
    response = llm.invoke([
        SystemMessage(content="Answer the user's question using only the supplied document excerpts. If they do not contain the answer, say you do not know based on these documents. Do not invent facts. Cite claims with [Source N]."),
        HumanMessage(content=f"Document excerpts:\n{context}\n\nQuestion: {question}"),
    ])
    sources = [{"filename": h["filename"], "document_id": str(h["document_id"]), "chunk_index": h["chunk_index"], "score": round(float(h["score"]), 4), "excerpt": h["content"][:500]} for h in relevant]
    return {"answer": response.content, "sources": sources}
