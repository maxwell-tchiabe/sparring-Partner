import asyncio
import tempfile
import time
import unittest
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from langchain_core.messages import AIMessage, HumanMessage
from rank_bm25 import BM25Okapi

from ai_companion.core.prompts import (
    CHARACTER_CARD_PROMPT,
    DOMAIN_ROLE_INSTRUCTIONS,
    NO_DOMAIN_ROLE_INSTRUCTIONS,
    NO_RETRIEVED_EVIDENCE,
    format_knowledge_evidence,
)
from ai_companion.graph.graph import create_workflow_graph
from ai_companion.graph.nodes import (
    _character_prompt_context,
    conversation_node,
    domain_detection_node,
    knowledge_retrieval_node,
)
from ai_companion.models.message import KnowledgeSource, Message, MessageContent
from ai_companion.modules.knowledge_base.citations import build_knowledge_sources
from ai_companion.modules.knowledge_base.importer import (
    _EXPECTED_COLUMNS,
    _extract_copy_sections,
    import_knowledge_base,
)
from ai_companion.modules.knowledge_base.retriever import (
    DOMAIN_CATEGORIES,
    EvidenceChunk,
    KnowledgeBaseRetriever,
    reciprocal_rank_fusion,
)
from ai_companion.modules.schedules.context_generation import ScheduleContextGenerator


def _dump_text() -> str:
    docs_columns = ", ".join(_EXPECTED_COLUMNS["documents"])
    chunk_columns = ", ".join(_EXPECTED_COLUMNS["document_chunks"])
    return (
        f"COPY public.documents ({docs_columns}) FROM stdin;\n"
        "1\t/source.pdf\t\\N\tsha\t1\tTitle\t\\N\t\\N\t\\N\t"
        "Immobilien\t\\N\t\\N\tsentence-transformers/all-MiniLM-L6-v2\t"
        "{}\t2026-01-01 00:00:00+00\n"
        "\\.\n"
        f"COPY public.document_chunks ({chunk_columns}) FROM stdin;\n"
        "1\t1\t0\tChunk text\t1\t1\t{1}\t\\N\t[0.1,0.2]\n"
        "\\.\n"
    )


class _Transaction:
    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False


class _ImportConnection:
    def __init__(self):
        self.statements = []
        self.copies = []
        self.closed = False

    def transaction(self):
        return _Transaction()

    async def execute(self, statement):
        self.statements.append(statement)

    async def copy_to_table(self, table_name, **kwargs):
        self.copies.append(
            (table_name, kwargs["columns"], Path(kwargs["source"]).read_text())
        )

    async def close(self):
        self.closed = True


def _chunk(chunk_id: int, content: str | None = None) -> EvidenceChunk:
    return EvidenceChunk(
        chunk_id=chunk_id,
        content=content or f"Evidence {chunk_id}",
        title=f"Document {chunk_id}",
        category="Immobilien",
        source_url=None,
        institution=None,
        publication_date=date(2026, 1, 1),
        legal_validity=None,
        version=None,
        page_numbers=(chunk_id,),
    )


class KnowledgeBaseImporterTests(unittest.TestCase):
    def test_extracts_only_expected_copy_sections(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "dump.sql"
            path.write_text(_dump_text(), encoding="utf-8")

            sections = _extract_copy_sections(path, Path(temp_dir))

            self.assertEqual(sections["documents"].row_count, 1)
            self.assertEqual(sections["document_chunks"].row_count, 1)
            self.assertEqual(
                sections["documents"].columns, _EXPECTED_COLUMNS["documents"]
            )

    def test_rejects_missing_copy_sections(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = Path(temp_dir) / "dump.sql"
            path.write_text("SELECT 1;\n", encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "missing COPY sections"):
                _extract_copy_sections(path, Path(temp_dir))

    def test_import_replaces_snapshot_transactionally_and_maps_table_names(self):
        async def run_test():
            with tempfile.TemporaryDirectory() as temp_dir:
                path = Path(temp_dir) / "dump.sql"
                path.write_text(_dump_text(), encoding="utf-8")
                connection = _ImportConnection()
                with patch(
                    "ai_companion.modules.knowledge_base.importer.asyncpg.connect",
                    new=AsyncMock(return_value=connection),
                ):
                    counts = await import_knowledge_base(
                        path, "postgresql+asyncpg://user:pass@localhost/db"
                    )

            self.assertEqual(
                counts,
                {"knowledge_documents": 1, "knowledge_document_chunks": 1},
            )
            self.assertIn("TRUNCATE TABLE", connection.statements[0])
            self.assertEqual(
                [table for table, _, _ in connection.copies],
                ["knowledge_documents", "knowledge_document_chunks"],
            )
            self.assertTrue(connection.closed)

        asyncio.run(run_test())


class KnowledgeBaseRetrievalTests(unittest.TestCase):
    def test_rrf_promotes_chunks_present_in_both_rankings(self):
        first, second, third = _chunk(1), _chunk(2), _chunk(3)

        fused = reciprocal_rank_fusion([[first, second], [second, third]])

        self.assertEqual([chunk.chunk_id for chunk in fused], [2, 1, 3])

    def test_retrieve_uses_original_query_for_bm25_and_reranker(self):
        async def run_test():
            retriever = KnowledgeBaseRetriever(
                session_factory=MockSessionFactory(),
                embedding_store=SimpleNamespace(encode_text=AsyncMock()),
                reranker=object(),
            )
            bm25_results = [_chunk(1)]
            vector_results = [_chunk(2)]
            retriever._search_bm25 = AsyncMock(return_value=bm25_results)
            retriever._search_vectors = AsyncMock(return_value=vector_results)
            retriever._rerank = AsyncMock(return_value=[_chunk(2)])

            result = await retriever.retrieve(
                original_query="Wie funktioniert eine Baufinanzierung?",
                hypothetical_document="Hypothetischer Finanzierungstext",
                domain="financing_mortgages",
            )

            retriever._search_bm25.assert_awaited_once_with(
                "Wie funktioniert eine Baufinanzierung?", "Finanzierung"
            )
            retriever._search_vectors.assert_awaited_once_with(
                "Hypothetischer Finanzierungstext", "Finanzierung"
            )
            retriever._rerank.assert_awaited_once()
            self.assertEqual(result[0]["chunk_id"], 2)

        asyncio.run(run_test())

    def test_unknown_domain_does_not_run_retrieval(self):
        async def run_test():
            retriever = KnowledgeBaseRetriever(
                session_factory=MockSessionFactory(),
                embedding_store=SimpleNamespace(encode_text=AsyncMock()),
                reranker=object(),
            )
            retriever._search_bm25 = AsyncMock()
            result = await retriever.retrieve("hello", "hypothetical", "none")

            self.assertEqual(result, [])
            retriever._search_bm25.assert_not_awaited()

        asyncio.run(run_test())

    def test_domain_categories_match_knowledge_base(self):
        self.assertEqual(DOMAIN_CATEGORIES["finance_investing"], "ETFs und Aktien")
        self.assertEqual(DOMAIN_CATEGORIES["taxes_legal"], "Steuern und Recht")

    def test_bm25_keeps_matching_chunks_with_negative_scores(self):
        async def run_test():
            retriever = KnowledgeBaseRetriever(
                session_factory=MockSessionFactory(),
                embedding_store=SimpleNamespace(encode_text=AsyncMock()),
                reranker=object(),
            )
            chunks = [_chunk(1, "common"), _chunk(2, "common")]
            retriever._index_loaded = True
            retriever._bm25_chunks = chunks
            retriever._bm25_tokens = [{"common"}, {"common"}]
            retriever._bm25 = BM25Okapi([["common"], ["common"]])

            results = await retriever._search_bm25("common", "Immobilien")

            self.assertEqual([chunk.chunk_id for chunk in results], [1, 2])

        asyncio.run(run_test())


class DomainPromptTests(unittest.TestCase):
    def test_empty_evidence_is_explicit(self):
        self.assertEqual(format_knowledge_evidence([]), NO_RETRIEVED_EVIDENCE)

    def test_evidence_has_citable_source_and_page(self):
        formatted = format_knowledge_evidence(
            [
                {
                    "title": "Property Guide",
                    "institution": "Public Office",
                    "publication_date": "2026-01-01",
                    "legal_validity": None,
                    "version": None,
                    "page_numbers": [2, 3],
                    "source_url": None,
                    "content": "Relevant excerpt",
                }
            ]
        )

        self.assertIn("[1] Property Guide", formatted)
        self.assertIn("Pages: 2, 3", formatted)
        self.assertIn("Relevant excerpt", formatted)


class DomainGraphNodeTests(unittest.TestCase):
    def test_detector_receives_recent_messages(self):
        async def run_test():
            messages = [
                HumanMessage(content="Hello"),
                AIMessage(content="Hi"),
                HumanMessage(content="Tell me about mortgages"),
            ]
            chain = SimpleNamespace(
                ainvoke=AsyncMock(return_value=SimpleNamespace(domain="financing_mortgages"))
            )
            with patch(
                "ai_companion.graph.nodes.get_domain_detection_chain",
                return_value=chain,
            ):
                result = await domain_detection_node({"messages": messages})

            chain.ainvoke.assert_awaited_once_with({"messages": messages[-3:]})
            self.assertEqual(result["detected_domain"], "financing_mortgages")

        asyncio.run(run_test())

    def test_non_domain_message_skips_hyde_and_retrieval(self):
        async def run_test():
            with (
                patch("ai_companion.graph.nodes.get_hyde_chain") as get_hyde,
                patch(
                    "ai_companion.graph.nodes.get_knowledge_base_retriever"
                ) as get_retriever,
            ):
                result = await knowledge_retrieval_node(
                    {"detected_domain": "none", "messages": []}
                )

            self.assertEqual(result["retrieved_evidence"], [])
            get_hyde.assert_not_called()
            get_retriever.assert_not_called()

        asyncio.run(run_test())

    def test_domain_message_uses_hyde_and_original_query_for_retrieval(self):
        async def run_test():
            query = "What should I consider before buying a home?"
            hyde_chain = SimpleNamespace(
                ainvoke=AsyncMock(return_value="A hypothetical real estate passage.")
            )
            retriever = SimpleNamespace(
                retrieve=AsyncMock(return_value=[{"chunk_id": 1}])
            )
            with (
                patch(
                    "ai_companion.graph.nodes.get_hyde_chain",
                    return_value=hyde_chain,
                ),
                patch(
                    "ai_companion.graph.nodes.get_knowledge_base_retriever",
                    return_value=retriever,
                ),
            ):
                result = await knowledge_retrieval_node(
                    {
                        "detected_domain": "real_estate",
                        "messages": [HumanMessage(content=query)],
                    }
                )

            hyde_chain.ainvoke.assert_awaited_once_with({"query": query})
            retriever.retrieve.assert_awaited_once_with(
                original_query=query,
                hypothetical_document="A hypothetical real estate passage.",
                domain="real_estate",
            )
            self.assertEqual(result["retrieved_evidence"], [{"chunk_id": 1}])

        asyncio.run(run_test())


class KnowledgeBaseImporterValidationTests(unittest.TestCase):
    def _write_dump(self, temp_dir: str, text: str) -> Path:
        path = Path(temp_dir) / "dump.sql"
        path.write_text(text, encoding="utf-8")
        return path

    def test_rejects_unexpected_column_layout(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write_dump(
                temp_dir,
                _dump_text().replace(
                    "document_id, source_path", "id, source_path", 1
                ),
            )

            with self.assertRaisesRegex(ValueError, "Unexpected column layout"):
                _extract_copy_sections(path, Path(temp_dir))

    def test_rejects_duplicate_copy_section(self):
        documents_section = _dump_text().split("COPY public.document_chunks")[0]
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write_dump(temp_dir, documents_section + documents_section)

            with self.assertRaisesRegex(ValueError, "Duplicate COPY section"):
                _extract_copy_sections(path, Path(temp_dir))

    def test_rejects_unterminated_copy_section(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write_dump(temp_dir, _dump_text().replace("\\.\n", ""))

            with self.assertRaisesRegex(ValueError, "Unterminated COPY section"):
                _extract_copy_sections(path, Path(temp_dir))

    def test_rejects_empty_copy_section(self):
        docs_columns = ", ".join(_EXPECTED_COLUMNS["documents"])
        chunk_columns = ", ".join(_EXPECTED_COLUMNS["document_chunks"])
        text = (
            f"COPY public.documents ({docs_columns}) FROM stdin;\n"
            "\\.\n"
            f"COPY public.document_chunks ({chunk_columns}) FROM stdin;\n"
            "1\t1\t0\tChunk text\t1\t1\t{1}\t\\N\t[0.1,0.2]\n"
            "\\.\n"
        )
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write_dump(temp_dir, text)

            with self.assertRaisesRegex(ValueError, "Empty COPY section"):
                _extract_copy_sections(path, Path(temp_dir))


class KnowledgeBaseIndexTests(unittest.TestCase):
    def _retriever(self) -> KnowledgeBaseRetriever:
        return KnowledgeBaseRetriever(
            session_factory=MockSessionFactory(),
            embedding_store=SimpleNamespace(
                encode_text=AsyncMock(return_value=[0.0] * 384)
            ),
            reranker=object(),
        )

    def test_invalidate_index_forces_reload(self):
        retriever = self._retriever()
        retriever._index_loaded = True
        retriever._index_loaded_at = time.monotonic()
        retriever._bm25_chunks = [_chunk(1)]

        retriever.invalidate_index()

        self.assertFalse(retriever._index_loaded)
        self.assertIsNone(retriever._index_loaded_at)
        self.assertEqual(retriever._bm25_chunks, [])

    def test_index_expires_after_ttl(self):
        retriever = self._retriever()
        with patch(
            "ai_companion.modules.knowledge_base.retriever.settings"
        ) as fake_settings:
            fake_settings.KNOWLEDGE_BASE_INDEX_TTL_SECONDS = 10
            retriever._index_loaded_at = time.monotonic() - 11
            self.assertTrue(retriever._index_expired())

            retriever._index_loaded_at = time.monotonic()
            self.assertFalse(retriever._index_expired())

            fake_settings.KNOWLEDGE_BASE_INDEX_TTL_SECONDS = 0
            self.assertFalse(retriever._index_expired())

    def test_search_vectors_maps_rows_and_embeds_hypothetical_document(self):
        rows = [
            {
                "chunk_id": 7,
                "content": "Excerpt",
                "page_numbers": [3, 4],
                "title": "Guide",
                "category": "Immobilien",
                "source_url": None,
                "institution": "Office",
                "publication_date": date(2026, 1, 1),
                "legal_validity": None,
                "version": "1",
            }
        ]
        embedding_store = SimpleNamespace(
            encode_text=AsyncMock(return_value=[0.0] * 384)
        )
        retriever = KnowledgeBaseRetriever(
            session_factory=_FakeSessionFactory(rows),
            embedding_store=embedding_store,
            reranker=object(),
        )

        async def run_test():
            chunks = await retriever._search_vectors("hypothetical", "Immobilien")

            self.assertEqual(len(chunks), 1)
            self.assertEqual(chunks[0].chunk_id, 7)
            self.assertEqual(chunks[0].page_numbers, (3, 4))
            self.assertEqual(chunks[0].publication_date, date(2026, 1, 1))

        asyncio.run(run_test())
        embedding_store.encode_text.assert_awaited_once_with("hypothetical")


class KnowledgeRetrievalFallbackTests(unittest.TestCase):
    def test_non_human_latest_message_returns_no_evidence(self):
        async def run_test():
            with patch("ai_companion.graph.nodes.get_hyde_chain") as get_hyde:
                result = await knowledge_retrieval_node(
                    {
                        "detected_domain": "real_estate",
                        "messages": [AIMessage(content="previous answer")],
                    }
                )

            self.assertEqual(result["retrieved_evidence"], [])
            get_hyde.assert_not_called()

        asyncio.run(run_test())

    def test_non_text_latest_message_returns_no_evidence(self):
        async def run_test():
            with patch("ai_companion.graph.nodes.get_hyde_chain") as get_hyde:
                result = await knowledge_retrieval_node(
                    {
                        "detected_domain": "real_estate",
                        "messages": [
                            HumanMessage(
                                content=[{"type": "text", "text": "describe this"}]
                            )
                        ],
                    }
                )

            self.assertEqual(result["retrieved_evidence"], [])
            get_hyde.assert_not_called()

        asyncio.run(run_test())

    def test_empty_hyde_output_returns_no_evidence(self):
        async def run_test():
            hyde_chain = SimpleNamespace(ainvoke=AsyncMock(return_value="   "))
            with (
                patch(
                    "ai_companion.graph.nodes.get_hyde_chain",
                    return_value=hyde_chain,
                ),
                patch(
                    "ai_companion.graph.nodes.get_knowledge_base_retriever"
                ) as get_retriever,
            ):
                result = await knowledge_retrieval_node(
                    {
                        "detected_domain": "real_estate",
                        "messages": [HumanMessage(content="question")],
                    }
                )

            self.assertEqual(result["retrieved_evidence"], [])
            get_retriever.assert_not_called()

        asyncio.run(run_test())


class KnowledgeCitationTests(unittest.TestCase):
    def test_build_knowledge_sources_preserves_prompt_numbering(self):
        evidence = [
            {
                "title": "Guide",
                "institution": "Verbraucherzentrale",
                "publication_date": "2025-01-01",
                "page_numbers": [1, 2],
                "source_url": "https://example.com/guide",
                "legal_validity": "2025",
                "version": "2",
                "content": "Excerpt",
            },
            {
                "title": "Second",
                "page_numbers": [4],
            },
        ]

        sources = build_knowledge_sources(evidence)

        self.assertEqual([source.index for source in sources], [1, 2])
        self.assertEqual(sources[0].title, "Guide")
        self.assertEqual(sources[0].institution, "Verbraucherzentrale")
        self.assertEqual(sources[0].publication_date, "2025-01-01")
        self.assertEqual(sources[0].page_numbers, [1, 2])
        self.assertEqual(sources[0].source_url, "https://example.com/guide")
        self.assertEqual(sources[0].legal_validity, "2025")
        self.assertEqual(sources[0].version, "2")
        self.assertEqual(sources[1].title, "Second")
        self.assertEqual(sources[1].page_numbers, [4])

    def test_build_knowledge_sources_accepts_non_string_publication_date(self):
        sources = build_knowledge_sources(
            [{"title": "Guide", "publication_date": date(2025, 1, 1)}]
        )

        self.assertEqual(sources[0].publication_date, "2025-01-01")

    def test_build_knowledge_sources_handles_empty_evidence(self):
        self.assertEqual(build_knowledge_sources([]), [])

    def test_message_content_serializes_sources_with_camel_case_aliases(self):
        content = MessageContent(
            type="conversation",
            text="Answer [1]",
            sources=[
                KnowledgeSource(
                    index=1,
                    title="Guide",
                    publication_date="2025-01-01",
                    page_numbers=[1, 2],
                    source_url="https://example.com/guide",
                )
            ],
        )

        dumped = content.model_dump(by_alias=True)

        self.assertEqual(dumped["sources"][0]["index"], 1)
        self.assertEqual(dumped["sources"][0]["title"], "Guide")
        self.assertEqual(dumped["sources"][0]["publicationDate"], "2025-01-01")
        self.assertEqual(dumped["sources"][0]["pageNumbers"], [1, 2])
        self.assertEqual(
            dumped["sources"][0]["sourceUrl"], "https://example.com/guide"
        )
        self.assertNotIn("publication_date", dumped["sources"][0])

    def test_message_serializes_nested_sources_with_camel_case_aliases(self):
        message = Message(
            session_id="session-1",
            sender="assistant",
            content=MessageContent(
                type="conversation",
                text="Answer [1]",
                sources=[
                    KnowledgeSource(
                        index=1,
                        title="Guide",
                        publication_date="2025-01-01",
                    )
                ],
            ),
        )

        dumped = message.model_dump(by_alias=True)

        self.assertEqual(
            dumped["content"]["sources"][0]["publicationDate"], "2025-01-01"
        )
        self.assertEqual(dumped["content"]["sources"][0]["title"], "Guide")

    def test_message_content_round_trips_sources_from_snake_case_storage(self):
        content = MessageContent(
            type="conversation",
            text="Answer [1]",
            sources=[
                KnowledgeSource(
                    index=1,
                    title="Guide",
                    publication_date="2025-01-01",
                    page_numbers=[1, 2],
                )
            ],
        )

        restored = MessageContent.model_validate(
            content.model_dump(by_alias=False)
        )

        self.assertIsNotNone(restored.sources)
        self.assertEqual(restored.sources[0].title, "Guide")
        self.assertEqual(restored.sources[0].publication_date, "2025-01-01")
        self.assertEqual(restored.sources[0].page_numbers, [1, 2])

    def test_message_content_without_sources_is_backward_compatible(self):
        content = MessageContent.model_validate(
            {"type": "conversation", "text": "Hello"}
        )

        self.assertIsNone(content.sources)


class CharacterPromptContextTests(unittest.TestCase):
    def test_character_prompt_uses_only_supported_context_keys(self):
        formatted = CHARACTER_CARD_PROMPT.format(
            memory_context="",
            current_activity="",
            domain_instructions=NO_DOMAIN_ROLE_INSTRUCTIONS,
            knowledge_section="",
        )

        self.assertNotIn("{retrieved_evidence}", formatted)
        self.assertIn(NO_DOMAIN_ROLE_INSTRUCTIONS, formatted)

    def test_non_domain_turn_omits_knowledge_section(self):
        context = _character_prompt_context({"detected_domain": "none"})

        self.assertEqual(context["knowledge_section"], "")
        self.assertEqual(
            context["domain_instructions"], NO_DOMAIN_ROLE_INSTRUCTIONS
        )

    def test_domain_turn_includes_evidence_section(self):
        context = _character_prompt_context(
            {
                "detected_domain": "real_estate",
                "retrieved_evidence": [
                    {"title": "Guide", "content": "Excerpt", "page_numbers": [1]}
                ],
            }
        )

        self.assertEqual(
            context["domain_instructions"], DOMAIN_ROLE_INSTRUCTIONS["real_estate"]
        )
        self.assertIn(
            "# Retrieved Knowledge-Base Evidence", context["knowledge_section"]
        )
        self.assertIn("Excerpt", context["knowledge_section"])

    def test_conversation_node_forwards_prompt_context(self):
        async def run_test():
            chain = SimpleNamespace(ainvoke=AsyncMock(return_value="reply"))
            state = {
                "messages": [HumanMessage(content="Tell me about mortgages")],
                "detected_domain": "financing_mortgages",
                "retrieved_evidence": [
                    {"title": "Guide", "content": "Excerpt", "page_numbers": [2]}
                ],
                "memory_context": "",
            }
            with (
                patch(
                    "ai_companion.graph.nodes.get_character_response_chain",
                    return_value=chain,
                ),
                patch.object(
                    ScheduleContextGenerator,
                    "get_current_activity",
                    return_value="Working",
                ),
            ):
                result = await conversation_node(state, {})

            payload = chain.ainvoke.await_args.args[0]
            self.assertEqual(
                payload["domain_instructions"],
                DOMAIN_ROLE_INSTRUCTIONS["financing_mortgages"],
            )
            self.assertIn(
                "# Retrieved Knowledge-Base Evidence", payload["knowledge_section"]
            )
            self.assertEqual(result["messages"].content, "reply")

        asyncio.run(run_test())


class GraphWiringTests(unittest.TestCase):
    def test_knowledge_nodes_are_wired_into_the_workflow(self):
        edges = {
            (edge.source, edge.target)
            for edge in create_workflow_graph().compile().get_graph().edges
        }

        self.assertIn(("router_node", "domain_detection_node"), edges)
        self.assertIn(("domain_detection_node", "context_injection_node"), edges)
        self.assertIn(("memory_injection_node", "knowledge_retrieval_node"), edges)
        for target in ("conversation_node", "image_node", "audio_node"):
            self.assertIn(("knowledge_retrieval_node", target), edges)


class MockSessionFactory:
    def __call__(self):
        raise AssertionError("Database access is not expected in this test")


class _FakeMappings:
    def __init__(self, rows):
        self._rows = rows

    def all(self):
        return self._rows


class _FakeResult:
    def __init__(self, rows):
        self._rows = rows

    def mappings(self):
        return _FakeMappings(self._rows)


class _FakeSession:
    def __init__(self, rows):
        self._rows = rows
        self.statement = None

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def execute(self, statement):
        self.statement = statement
        return _FakeResult(self._rows)


class _FakeSessionFactory:
    def __init__(self, rows):
        self._rows = rows

    def __call__(self):
        return _FakeSession(self._rows)


if __name__ == "__main__":
    unittest.main()
