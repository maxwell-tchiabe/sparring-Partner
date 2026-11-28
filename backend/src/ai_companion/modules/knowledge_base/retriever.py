"""Hybrid document retrieval for finance and property questions."""

from __future__ import annotations

import asyncio
import re
import time
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from typing import Any

from rank_bm25 import BM25Okapi
from sqlalchemy import select

from ai_companion.database.session import AsyncSessionLocal
from ai_companion.database.tables import KnowledgeDocument, KnowledgeDocumentChunk
from ai_companion.modules.memory.long_term.vector_store import get_vector_store
from ai_companion.settings import settings

DOMAIN_CATEGORIES = {
    "finance_investing": "ETFs und Aktien",
    "financing_mortgages": "Finanzierung",
    "real_estate": "Immobilien",
    "taxes_legal": "Steuern und Recht",
}

BM25_CANDIDATE_COUNT = 20
VECTOR_CANDIDATE_COUNT = 20
RERANK_CANDIDATE_COUNT = 20
FINAL_EVIDENCE_COUNT = 5
RRF_K = 60
RERANKER_MODEL = "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1"
_TOKEN_PATTERN = re.compile(r"\w+", re.UNICODE)


@dataclass(frozen=True)
class EvidenceChunk:
    chunk_id: int
    content: str
    title: str
    category: str | None
    source_url: str | None
    institution: str | None
    publication_date: date | None
    legal_validity: str | None
    version: str | None
    page_numbers: tuple[int, ...]

    def as_dict(self) -> dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "content": self.content,
            "title": self.title,
            "category": self.category,
            "source_url": self.source_url,
            "institution": self.institution,
            "publication_date": (
                self.publication_date.isoformat() if self.publication_date else None
            ),
            "legal_validity": self.legal_validity,
            "version": self.version,
            "page_numbers": list(self.page_numbers),
        }


def _tokenize(text: str) -> list[str]:
    return _TOKEN_PATTERN.findall(text.casefold())


def reciprocal_rank_fusion(
    rankings: list[list[EvidenceChunk]],
    limit: int = RERANK_CANDIDATE_COUNT,
    rrf_k: int = RRF_K,
) -> list[EvidenceChunk]:
    scores: dict[int, tuple[float, EvidenceChunk]] = {}
    for ranking in rankings:
        for rank, chunk in enumerate(ranking, start=1):
            current_score, _ = scores.get(chunk.chunk_id, (0.0, chunk))
            scores[chunk.chunk_id] = (
                current_score + 1 / (rrf_k + rank),
                chunk,
            )
    fused = sorted(
        scores.values(),
        key=lambda item: (-item[0], item[1].chunk_id),
    )
    return [chunk for _, chunk in fused[:limit]]


@lru_cache(maxsize=1)
def _load_reranker() -> Any:
    from sentence_transformers import CrossEncoder

    return CrossEncoder(RERANKER_MODEL, device="cpu")


class KnowledgeBaseRetriever:
    def __init__(
        self,
        session_factory=AsyncSessionLocal,
        embedding_store=None,
        reranker=None,
    ):
        self.session_factory = session_factory
        self.embedding_store = embedding_store or get_vector_store()
        self.reranker = reranker
        self._index_lock = asyncio.Lock()
        self._index_loaded = False
        self._index_loaded_at: float | None = None
        self._bm25: BM25Okapi | None = None
        self._bm25_chunks: list[EvidenceChunk] = []
        self._bm25_tokens: list[set[str]] = []

    def invalidate_index(self) -> None:
        """Drop the in-process BM25 index so the next search reloads from the database."""
        self._index_loaded = False
        self._index_loaded_at = None
        self._bm25 = None
        self._bm25_chunks = []
        self._bm25_tokens = []

    def _index_expired(self) -> bool:
        ttl = settings.KNOWLEDGE_BASE_INDEX_TTL_SECONDS
        if ttl <= 0 or self._index_loaded_at is None:
            return False
        return (time.monotonic() - self._index_loaded_at) >= ttl

    @staticmethod
    def _row_to_chunk(row) -> EvidenceChunk:
        return EvidenceChunk(
            chunk_id=row["chunk_id"],
            content=row["content"],
            title=row["title"],
            category=row["category"],
            source_url=row["source_url"],
            institution=row["institution"],
            publication_date=row["publication_date"],
            legal_validity=row["legal_validity"],
            version=row["version"],
            page_numbers=tuple(row["page_numbers"] or ()),
        )

    @staticmethod
    def _document_columns():
        return (
            KnowledgeDocumentChunk.chunk_id.label("chunk_id"),
            KnowledgeDocumentChunk.content.label("content"),
            KnowledgeDocumentChunk.page_numbers.label("page_numbers"),
            KnowledgeDocument.title.label("title"),
            KnowledgeDocument.category.label("category"),
            KnowledgeDocument.source_url.label("source_url"),
            KnowledgeDocument.institution.label("institution"),
            KnowledgeDocument.publication_date.label("publication_date"),
            KnowledgeDocument.legal_validity.label("legal_validity"),
            KnowledgeDocument.version.label("version"),
        )

    async def _load_bm25_index(self) -> None:
        if self._index_loaded and not self._index_expired():
            return

        async with self._index_lock:
            if self._index_loaded and not self._index_expired():
                return

            statement = (
                select(*self._document_columns())
                .join(
                    KnowledgeDocument,
                    KnowledgeDocument.document_id
                    == KnowledgeDocumentChunk.document_id,
                )
                .order_by(
                    KnowledgeDocumentChunk.document_id,
                    KnowledgeDocumentChunk.chunk_index,
                )
            )
            async with self.session_factory() as session:
                rows = (await session.execute(statement)).mappings().all()

            self._bm25_chunks = [self._row_to_chunk(row) for row in rows]
            tokenized_corpus = [_tokenize(chunk.content) for chunk in self._bm25_chunks]
            self._bm25_tokens = [set(tokens) for tokens in tokenized_corpus]
            self._bm25 = BM25Okapi(tokenized_corpus) if tokenized_corpus else None
            self._index_loaded = True
            self._index_loaded_at = time.monotonic()

    async def _search_bm25(self, query: str, category: str) -> list[EvidenceChunk]:
        await self._load_bm25_index()
        query_tokens = _tokenize(query)
        if not query_tokens or self._bm25 is None:
            return []

        scores = self._bm25.get_scores(query_tokens)
        query_token_set = set(query_tokens)
        ranked = sorted(
            (
                (float(score), chunk)
                for score, chunk, document_tokens in zip(
                    scores, self._bm25_chunks, self._bm25_tokens, strict=True
                )
                if chunk.category == category
                and query_token_set.intersection(document_tokens)
            ),
            key=lambda item: (-item[0], item[1].chunk_id),
        )
        return [chunk for _, chunk in ranked[:BM25_CANDIDATE_COUNT]]

    async def _search_vectors(
        self, hypothetical_document: str, category: str
    ) -> list[EvidenceChunk]:
        embedding = await self.embedding_store.encode_text(hypothetical_document)
        distance = KnowledgeDocumentChunk.embedding.cosine_distance(embedding)
        statement = (
            select(*self._document_columns(), distance.label("distance"))
            .join(
                KnowledgeDocument,
                KnowledgeDocument.document_id == KnowledgeDocumentChunk.document_id,
            )
            .where(KnowledgeDocument.category == category)
            .order_by(distance)
            .limit(VECTOR_CANDIDATE_COUNT)
        )
        async with self.session_factory() as session:
            rows = (await session.execute(statement)).mappings().all()
        return [self._row_to_chunk(row) for row in rows]

    async def _rerank(
        self, original_query: str, candidates: list[EvidenceChunk]
    ) -> list[EvidenceChunk]:
        if not candidates:
            return []
        reranker = self.reranker or await asyncio.to_thread(_load_reranker)
        scores = await asyncio.to_thread(
            reranker.predict,
            [(original_query, chunk.content) for chunk in candidates],
            batch_size=16,
        )
        ranked = sorted(
            zip(scores, candidates, strict=True),
            key=lambda item: (-float(item[0]), item[1].chunk_id),
        )
        return [chunk for _, chunk in ranked[:FINAL_EVIDENCE_COUNT]]

    async def retrieve(
        self,
        original_query: str,
        hypothetical_document: str,
        domain: str,
    ) -> list[dict[str, Any]]:
        category = DOMAIN_CATEGORIES.get(domain)
        if category is None:
            return []

        bm25_results, vector_results = await asyncio.gather(
            self._search_bm25(original_query, category),
            self._search_vectors(hypothetical_document, category),
        )
        candidates = reciprocal_rank_fusion([bm25_results, vector_results])
        reranked = await self._rerank(original_query, candidates)
        return [chunk.as_dict() for chunk in reranked]


@lru_cache(maxsize=1)
def get_knowledge_base_retriever() -> KnowledgeBaseRetriever:
    return KnowledgeBaseRetriever()
