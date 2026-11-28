"""Import a pg_dump plain-SQL knowledge-base export into app-managed tables."""

from __future__ import annotations

import argparse
import asyncio
import logging
import re
import tempfile
from dataclasses import dataclass
from pathlib import Path

import asyncpg

logger = logging.getLogger(__name__)

_COPY_HEADER = re.compile(
    r"^COPY public\.(documents|document_chunks) \(([^)]+)\) FROM stdin;$"
)
_EXPECTED_COLUMNS = {
    "documents": (
        "document_id",
        "source_path",
        "source_url",
        "sha256",
        "page_count",
        "title",
        "institution",
        "publication_date",
        "legal_validity",
        "category",
        "language",
        "version",
        "embedding_model",
        "metadata",
        "updated_at",
    ),
    "document_chunks": (
        "chunk_id",
        "document_id",
        "chunk_index",
        "content",
        "page_start",
        "page_end",
        "page_numbers",
        "section_title",
        "embedding",
    ),
}
_TARGET_TABLES = {
    "documents": "knowledge_documents",
    "document_chunks": "knowledge_document_chunks",
}


@dataclass(frozen=True)
class CopySection:
    table: str
    columns: tuple[str, ...]
    path: Path
    row_count: int


def _extract_copy_sections(dump_path: Path, temp_dir: Path) -> dict[str, CopySection]:
    sections: dict[str, CopySection] = {}
    with dump_path.open("r", encoding="utf-8", newline="") as dump:
        for line in dump:
            match = _COPY_HEADER.match(line.rstrip("\r\n"))
            if not match:
                continue

            source_table = match.group(1)
            columns = tuple(column.strip() for column in match.group(2).split(","))
            if columns != _EXPECTED_COLUMNS[source_table]:
                raise ValueError(
                    f"Unexpected column layout in {source_table} COPY section"
                )
            if source_table in sections:
                raise ValueError(f"Duplicate COPY section for {source_table}")

            section_path = temp_dir / f"{source_table}.copy"
            row_count = 0
            with section_path.open("w", encoding="utf-8", newline="") as section:
                for data_line in dump:
                    if data_line.rstrip("\r\n") == r"\.":
                        break
                    section.write(data_line)
                    row_count += 1
                else:
                    raise ValueError(
                        f"Unterminated COPY section for {source_table}"
                    )

            if row_count == 0:
                raise ValueError(f"Empty COPY section for {source_table}")
            sections[source_table] = CopySection(
                table=source_table,
                columns=columns,
                path=section_path,
                row_count=row_count,
            )

    missing = set(_EXPECTED_COLUMNS) - sections.keys()
    if missing:
        raise ValueError(f"Knowledge-base dump is missing COPY sections: {sorted(missing)}")
    return sections


async def import_knowledge_base(dump_path: Path, database_url: str) -> dict[str, int]:
    """Replace the imported document snapshot atomically from a pg_dump export."""
    if not dump_path.is_file():
        raise FileNotFoundError(f"Knowledge-base dump not found: {dump_path}")

    dsn = database_url.replace("postgresql+asyncpg://", "postgresql://", 1)
    with tempfile.TemporaryDirectory(prefix="knowledge-base-import-") as temp_name:
        sections = _extract_copy_sections(dump_path, Path(temp_name))
        connection = await asyncpg.connect(dsn)
        try:
            async with connection.transaction():
                await connection.execute(
                    "TRUNCATE TABLE public.knowledge_document_chunks, "
                    "public.knowledge_documents RESTART IDENTITY"
                )
                for source_table in ("documents", "document_chunks"):
                    section = sections[source_table]
                    target_table = _TARGET_TABLES[source_table]
                    await connection.copy_to_table(
                        target_table,
                        source=section.path,
                        schema_name="public",
                        columns=section.columns,
                        format="text",
                    )

                for table, column in (
                    ("knowledge_documents", "document_id"),
                    ("knowledge_document_chunks", "chunk_id"),
                ):
                    await connection.execute(
                        f"""
                        SELECT setval(
                            pg_get_serial_sequence('public.{table}', '{column}'),
                            COALESCE((SELECT MAX({column}) FROM public.{table}), 1),
                            EXISTS(SELECT 1 FROM public.{table})
                        )
                        """
                    )
        finally:
            await connection.close()

    counts = {
        _TARGET_TABLES[source_table]: section.row_count
        for source_table, section in sections.items()
    }
    logger.info(
        "Imported %d documents and %d chunks from %s",
        counts["knowledge_documents"],
        counts["knowledge_document_chunks"],
        dump_path.name,
    )
    return counts


def _database_url() -> str:
    from ai_companion.settings import settings

    return settings.DATABASE_URL


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dump", type=Path, help="Path to the knowledge_base.sql dump")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    asyncio.run(import_knowledge_base(args.dump, _database_url()))


if __name__ == "__main__":
    main()
