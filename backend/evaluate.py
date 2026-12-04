"""Run a labeled, live RAG evaluation; no scores are produced without a dataset."""
import argparse
import json
import re
from pathlib import Path

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from app.core.config import get_settings
from app.services.rag import answer_question


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path, help="JSON array: question, relevant_document_ids, reference_answer")
    args = parser.parse_args()
    settings = get_settings()
    if not settings.groq_api_key:
        parser.error("GROQ_API_KEY must be configured")
    cases = json.loads(args.dataset.read_text(encoding="utf-8"))
    if not cases:
        parser.error("Evaluation dataset must contain at least one case")
    judge = ChatGroq(model=settings.groq_model, api_key=settings.groq_api_key, temperature=0)
    precisions, recalls, relevance = [], [], []
    for case in cases:
        result = answer_question(case["question"])
        retrieved = {source["document_id"] for source in result["sources"]}
        expected = set(case["relevant_document_ids"])
        overlap = retrieved & expected
        precisions.append(len(overlap) / len(retrieved) if retrieved else 0.0)
        recalls.append(len(overlap) / len(expected) if expected else 0.0)
        rating = judge.invoke([
            SystemMessage(content="Rate answer relevance and faithfulness to the reference answer from 1 (unrelated or incorrect) to 5 (fully relevant and correct). Output only one integer."),
            HumanMessage(content=f"Question: {case['question']}\nReference answer: {case['reference_answer']}\nAssistant answer: {result['answer']}"),
        ]).content
        match = re.search(r"\b([1-5])\b", str(rating))
        if not match:
            raise RuntimeError(f"Judge returned an invalid rating for case {case['question']!r}: {rating!r}")
        relevance.append(int(match.group(1)))
    print(json.dumps({
        "cases": len(cases),
        "retrieval_precision_macro": round(sum(precisions) / len(precisions), 4),
        "retrieval_recall_macro": round(sum(recalls) / len(recalls), 4),
        "answer_relevance_mean_1_to_5": round(sum(relevance) / len(relevance), 2),
        "answer_relevance_ratings": relevance,
    }, indent=2))


if __name__ == "__main__":
    main()
