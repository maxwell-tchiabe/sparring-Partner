import asyncio
from dataclasses import dataclass
from datetime import datetime
from functools import lru_cache
from typing import Any, ClassVar
from uuid import UUID, uuid4

from sentence_transformers import SentenceTransformer
from sqlalchemy import select

from ai_companion.database.session import AsyncSessionLocal
from ai_companion.database.tables import LongTermMemory


@dataclass
class Memory:
    """Represents a memory entry in the vector store."""

    text: str
    metadata: dict[str, Any]
    score: float | None = None

    @property
    def id(self) -> str | None:
        return self.metadata.get("id")

    @property
    def timestamp(self) -> datetime | None:
        ts = self.metadata.get("timestamp")
        return datetime.fromisoformat(ts) if ts else None


class VectorStore:
    """Store and search user-scoped memories in PostgreSQL with pgvector."""

    EMBEDDING_MODEL = "all-MiniLM-L6-v2"
    SIMILARITY_THRESHOLD = 0.9
    _instance: ClassVar["VectorStore | None"] = None
    _initialized: bool = False

    def __new__(cls) -> "VectorStore":  # noqa: PYI034
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self) -> None:
        if not self._initialized:
            self.model = SentenceTransformer(self.EMBEDDING_MODEL)
            self.session_factory = AsyncSessionLocal
            self._initialized = True

    async def encode_text(self, text: str) -> list[float]:
        embedding = await asyncio.to_thread(self.model.encode, text)
        return embedding.tolist()

    def _to_memory(
        self, row: LongTermMemory, score: float | None = None
    ) -> Memory:
        metadata = dict(row.memory_metadata)
        metadata["id"] = str(row.id)
        metadata.setdefault("timestamp", row.created_at.isoformat())
        return Memory(text=row.text, metadata=metadata, score=score)

    async def find_similar_memory(self, text: str, user_id: str) -> Memory | None:
        """Find a user's closest memory when its cosine similarity meets the threshold."""
        results = await self.search_memories(text, user_id=user_id, k=1)
        if (
            results
            and results[0].score is not None
            and results[0].score >= self.SIMILARITY_THRESHOLD
        ):
            return results[0]
        return None

    async def store_memory(
        self, text: str, user_id: str, metadata: dict[str, Any]
    ) -> None:
        """Insert a memory or update a similar memory belonging to the same user."""
        embedding = await self.encode_text(text)
        distance = LongTermMemory.embedding.cosine_distance(embedding)
        similarity = (1 - distance).label("similarity")
        statement = (
            select(LongTermMemory, similarity)
            .where(LongTermMemory.user_id == user_id)
            .order_by(distance)
            .limit(1)
        )

        async with self.session_factory() as session, session.begin():
            result = await session.execute(statement)
            closest = result.first()
            memory_id = UUID(str(metadata["id"])) if metadata.get("id") else uuid4()
            if closest and closest[1] >= self.SIMILARITY_THRESHOLD:
                row = closest[0]
                row.text = text
                row.memory_metadata = dict(metadata)
                row.embedding = embedding
            else:
                session.add(
                    LongTermMemory(
                        id=memory_id,
                        user_id=user_id,
                        text=text,
                        memory_metadata=dict(metadata),
                        embedding=embedding,
                    )
                )

    async def search_memories(
        self, query: str, user_id: str, k: int = 5
    ) -> list[Memory]:
        """Return the nearest memories for one user, ordered by cosine similarity."""
        query_embedding = await self.encode_text(query)
        distance = LongTermMemory.embedding.cosine_distance(query_embedding)
        similarity = (1 - distance).label("similarity")
        statement = (
            select(LongTermMemory, similarity)
            .where(LongTermMemory.user_id == user_id)
            .order_by(distance)
            .limit(k)
        )
        async with self.session_factory() as session:
            results = await session.execute(statement)
            return [
                self._to_memory(row, score)
                for row, score in results.all()
            ]


@lru_cache
def get_vector_store() -> VectorStore:
    """Get or create the VectorStore singleton instance."""
    return VectorStore()
