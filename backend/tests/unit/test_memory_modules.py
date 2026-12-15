import logging
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

from sqlalchemy.dialects import postgresql

import ai_companion.modules.memory.long_term.memory_manager as memory_manager_module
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


def _make_store(session):
    store = object.__new__(VectorStore)
    store.model = SimpleNamespace(encode=Mock(return_value=_Embedding([0.1, 0.2])))
    store.session_factory = lambda: session
    return store


def _make_manager():
    vector_store = SimpleNamespace(
        find_similar_memory=AsyncMock(return_value=None),
        store_memory=AsyncMock(),
        search_memories=AsyncMock(return_value=[]),
    )
    manager = object.__new__(MemoryManager)
    manager.vector_store = vector_store
    manager.logger = logging.getLogger(__name__)
    return manager, vector_store


def test_memory_properties_read_metadata():
    timestamp = "2026-01-02T03:04:05"
    memory = Memory(
        text="Likes hiking",
        metadata={"id": "memory-1", "timestamp": timestamp},
        score=0.95,
    )

    assert memory.id == "memory-1"
    assert memory.timestamp == datetime.fromisoformat(timestamp)


async def test_search_memories_filters_by_user_and_maps_pgvector_score():
    row = LongTermMemory(
        id=uuid4(),
        user_id="user-1",
        text="Likes hiking",
        memory_metadata={"timestamp": "2026-01-02T03:04:05"},
        embedding=[0.1, 0.2],
        created_at=datetime.fromisoformat("2026-01-02T03:04:05"),
    )
    session = _Session(rows=[(row, 0.96)])
    store = _make_store(session)

    result = await store.search_memories("outdoor activities", user_id="user-1", k=1)

    assert result[0].text == "Likes hiking"
    assert result[0].id == str(row.id)
    assert result[0].score == 0.96
    compiled = session.statement.compile(dialect=postgresql.dialect())
    assert "long_term_memories.user_id =" in compiled.string
    assert "user-1" in compiled.params.values()


async def test_store_memory_scopes_duplicate_check_to_user():
    session = _Session()
    store = _make_store(session)

    await store.store_memory(
        "Likes hiking",
        user_id="user-1",
        metadata={"id": str(uuid4())},
    )

    compiled = session.statement.compile(dialect=postgresql.dialect())
    assert "long_term_memories.user_id =" in compiled.string
    assert "user-1" in compiled.params.values()
    assert session.added[0].user_id == "user-1"


async def test_find_similar_memory_applies_similarity_threshold():
    store = object.__new__(VectorStore)
    store.search_memories = AsyncMock(
        return_value=[Memory("text", {"id": "1"}, score=0.95)]
    )

    assert await store.find_similar_memory("query", user_id="user-1") is not None

    store.search_memories.return_value = [Memory("text", {"id": "1"}, score=0.89)]
    assert await store.find_similar_memory("query", user_id="user-1") is None


def test_configures_json_schema_output(monkeypatch):
    model = Mock()
    monkeypatch.setattr(memory_manager_module, "ChatGroq", Mock(return_value=model))
    monkeypatch.setattr(
        memory_manager_module, "get_vector_store", Mock(return_value=Mock())
    )

    MemoryManager()

    model.with_structured_output.assert_called_once_with(
        MemoryAnalysis,
        method="json_schema",
        strict=True,
    )


async def test_non_human_messages_are_ignored():
    manager, vector_store = _make_manager()
    manager._analyze_memory = AsyncMock()

    await manager.extract_and_store_memories(
        SimpleNamespace(type="ai", content="assistant message"),
        user_id="user-1",
    )

    manager._analyze_memory.assert_not_called()
    vector_store.store_memory.assert_not_called()


async def test_important_message_is_stored_when_no_similar_memory_exists():
    manager, vector_store = _make_manager()
    manager._analyze_memory = AsyncMock(
        return_value=MemoryAnalysis(is_important=True, formatted_memory="Likes hiking")
    )

    await manager.extract_and_store_memories(
        SimpleNamespace(type="human", content="I really enjoy hiking"),
        user_id="user-1",
    )

    vector_store.store_memory.assert_called_once()
    assert vector_store.store_memory.call_args.kwargs["text"] == "Likes hiking"
    assert vector_store.store_memory.call_args.kwargs["user_id"] == "user-1"


def test_format_memories_for_prompt_returns_bullets():
    manager, _ = _make_manager()

    assert (
        manager.format_memories_for_prompt(["Likes hiking", "Studies Spanish"])
        == "- Likes hiking\n- Studies Spanish"
    )
    assert manager.format_memories_for_prompt([]) == ""
