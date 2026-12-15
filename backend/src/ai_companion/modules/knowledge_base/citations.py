from typing import Any

from ai_companion.models.message import KnowledgeSource


def build_knowledge_sources(
    evidence: list[dict[str, Any]],
) -> list[KnowledgeSource]:
    """Map retrieved evidence chunks to numbered, client-safe citation sources."""
    sources: list[KnowledgeSource] = []

    for index, chunk in enumerate(evidence, start=1):
        publication_date = chunk.get("publication_date")
        if publication_date is not None and not isinstance(publication_date, str):
            publication_date = str(publication_date)

        sources.append(
            KnowledgeSource(
                index=index,
                title=str(chunk.get("title") or "Untitled source"),
                institution=chunk.get("institution"),
                publication_date=publication_date,
                page_numbers=list(chunk.get("page_numbers") or []),
                source_url=chunk.get("source_url"),
                legal_validity=chunk.get("legal_validity"),
                version=chunk.get("version"),
            )
        )

    return sources
