import asyncio
import logging
import unittest
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from uuid import uuid4

from sqlalchemy.dialects import postgresql

from ai_companion.database.tables import LongTermMemory
from ai_companion.modules.memory.long_term.memory_manager import (
    MemoryAnalysis,
    MemoryManager,
)
from ai_companion.modules.memory.long_term.vector_store import Memory, VectorStore


class _Embedding(list):
    def tolist(self):
        return list(self)


class _AsyncContext:
    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False


class _Session(_AsyncContext):
    def __init__(self, rows=()):
        self.rows = rows
        self.statement = None
        self.added = []

    def begin(self):
        return _AsyncContext()

    async def execute(self, statement):
        self.statement = statement
        return SimpleNamespace(all=lambda: self.rows, first=lambda: None)

    def add(self, row):
        self.added.append(row)


class MemoryTests(unittest.TestCase):
    def test_memory_properties_read_metadata(self):
        timestamp = "2026-01-02T03:04:05"
        memory = Memory(
            text="Likes hiking",
            metadata={"id": "memory-1", "timestamp": timestamp},
            score=0.95,
        )

        self.assertEqual(memory.id, "memory-1")
        self.assertEqual(memory.timestamp, datetime.fromisoformat(timestamp))


class VectorStoreTests(unittest.TestCase):
    def _make_store(self, session):
        store = object.__new__(VectorStore)
        store.model = SimpleNamespace(encode=Mock(return_value=_Embedding([0.1, 0.2])))
        store.session_factory = lambda: session
        return store

    def test_search_memories_filters_by_user_and_maps_pgvector_score(self):
        row = LongTermMemory(
            id=uuid4(),
            user_id="user-1",
            text="Likes hiking",
            memory_metadata={"timestamp": "2026-01-02T03:04:05"},
            embedding=[0.1, 0.2],
            created_at=datetime.fromisoformat("2026-01-02T03:04:05"),
        )
        session = _Session(rows=[(row, 0.96)])
        store = self._make_store(session)

        result = asyncio.run(
            store.search_memories("outdoor activities", user_id="user-1", k=1)
        )

        self.assertEqual(result[0].text, "Likes hiking")
        self.assertEqual(result[0].id, str(row.id))
        self.assertEqual(result[0].score, 0.96)
        compiled = session.statement.compile(dialect=postgresql.dialect())
        self.assertIn("long_term_memories.user_id =", compiled.string)
        self.assertIn("user-1", compiled.params.values())

    def test_store_memory_scopes_duplicate_check_to_user(self):
        session = _Session()
        store = self._make_store(session)

        asyncio.run(
            store.store_memory(
                "Likes hiking",
                user_id="user-1",
                metadata={"id": str(uuid4())},
            )
        )

        compiled = session.statement.compile(dialect=postgresql.dialect())
        self.assertIn("long_term_memories.user_id =", compiled.string)
        self.assertIn("user-1", compiled.params.values())
        self.assertEqual(session.added[0].user_id, "user-1")

    def test_find_similar_memory_applies_similarity_threshold(self):
        store = object.__new__(VectorStore)
        store.search_memories = AsyncMock(
            return_value=[Memory("text", {"id": "1"}, score=0.95)]
        )

        self.assertIsNotNone(
            asyncio.run(store.find_similar_memory("query", user_id="user-1"))
        )

        store.search_memories.return_value = [Memory("text", {"id": "1"}, score=0.89)]
        self.assertIsNone(
            asyncio.run(store.find_similar_memory("query", user_id="user-1"))
        )


class MemoryManagerTests(unittest.TestCase):
    @patch("ai_companion.modules.memory.long_term.memory_manager.ChatGroq")
    @patch("ai_companion.modules.memory.long_term.memory_manager.get_vector_store")
    def test_configures_json_schema_output(self, _get_vector_store, chat_groq):
        MemoryManager()

        chat_groq.return_value.with_structured_output.assert_called_once_with(
            MemoryAnalysis,
            method="json_schema",
            strict=True,
        )

    def setUp(self):
        self.vector_store = SimpleNamespace(
            find_similar_memory=AsyncMock(return_value=None),
            store_memory=AsyncMock(),
            search_memories=AsyncMock(return_value=[]),
        )
        self.manager = object.__new__(MemoryManager)
        self.manager.vector_store = self.vector_store
        self.manager.logger = logging.getLogger(__name__)

    def test_non_human_messages_are_ignored(self):
        self.manager._analyze_memory = AsyncMock()

        asyncio.run(
            self.manager.extract_and_store_memories(
                SimpleNamespace(type="ai", content="assistant message"),
                user_id="user-1",
            )
        )

        self.manager._analyze_memory.assert_not_called()
        self.vector_store.store_memory.assert_not_called()

    def test_important_message_is_stored_when_no_similar_memory_exists(self):
        self.manager._analyze_memory = AsyncMock(
            return_value=MemoryAnalysis(
                is_important=True, formatted_memory="Likes hiking"
            )
        )

        asyncio.run(
            self.manager.extract_and_store_memories(
                SimpleNamespace(type="human", content="I really enjoy hiking"),
                user_id="user-1",
            )
        )

        self.vector_store.store_memory.assert_called_once()
        self.assertEqual(
            self.vector_store.store_memory.call_args.kwargs["text"], "Likes hiking"
        )
        self.assertEqual(
            self.vector_store.store_memory.call_args.kwargs["user_id"], "user-1"
        )

    def test_format_memories_for_prompt_returns_bullets(self):
        self.assertEqual(
            self.manager.format_memories_for_prompt(["Likes hiking", "Studies Spanish"]),
            "- Likes hiking\n- Studies Spanish",
        )
        self.assertEqual(self.manager.format_memories_for_prompt([]), "")


if __name__ == "__main__":
    unittest.main()
