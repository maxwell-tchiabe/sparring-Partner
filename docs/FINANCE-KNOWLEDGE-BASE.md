41# Finance and property knowledge base

The chat graph can retrieve excerpts for finance/investing, financing/mortgages,
real-estate, and related tax/legal questions. The source `knowledge_base.sql` is an
external PostgreSQL plain-text dump; it is deliberately not stored in this repository
or uploaded through GitHub Actions.

The importer replaces the current knowledge-base snapshot atomically. It only reads
the dump's `documents` and `document_chunks` `COPY` sections; it does not execute SQL
from the dump. Run it only against the intended local or staging database.

## Local import (PowerShell)

From `backend/`, start the stack so PostgreSQL is healthy and Alembic has created the
knowledge-base tables:

```powershell
docker compose up --build -d api
$env:DATABASE_URL = "postgresql+asyncpg://postgres:postgres@localhost:5432/sparring"
uv run python -m ai_companion.modules.knowledge_base.importer `
  "C:\Users\maxwe\OneDrive\Dokumente\Private Projekte\knowledge-base\Dokumente\_ingestion\current\database\knowledge_base.sql"
Remove-Item Env:DATABASE_URL
docker compose restart api
```

The API rebuilds its in-process BM25 index after restart, and otherwise refreshes it
once `KNOWLEDGE_BASE_INDEX_TTL_SECONDS` has elapsed (default 300 seconds; set `0` to
keep the index for the process lifetime). An import therefore becomes visible without a
restart, at the next refresh after the TTL. The importer logs document and chunk counts,
not source contents. It uses a transaction: a failed import leaves the previous snapshot
intact.

## Staging import

Transfer the dump to the VPS using an operator-approved secure file-transfer method.
Do not add it to the repository, a GitHub Actions artifact, or a workflow checkout.
On the VPS, with the Compose stack and Alembic migrations up to date, run:

```sh
docker compose run --rm --no-deps \
  -v /opt/sparring-partner/import/knowledge_base.sql:/tmp/knowledge_base.sql:ro \
  api python -m ai_companion.modules.knowledge_base.importer /tmp/knowledge_base.sql
docker compose restart api
```

Replace the host path with the secure location used for the transferred dump. The
read-only bind mount prevents the importer from modifying the source file. Remove the
staging copy when the import has been verified, according to the operator's data
handling policy.

To verify row counts without displaying document content:

```sql
SELECT
  (SELECT count(*) FROM knowledge_documents) AS documents,
  (SELECT count(*) FROM knowledge_document_chunks) AS chunks;
```

Until a successful import is performed, finance/property questions still receive the
specialized role but the assistant must state that no knowledge-base evidence was
retrieved instead of fabricating citations.

## Retrieval behavior

For a detected domain, HyDE generates a hypothetical passage for vector search.
BM25 uses the original user query; the two ranked lists are combined using Reciprocal
Rank Fusion and reranked against the original query. The final prompt includes a
bounded number of excerpts with source title, available institution/date/version,
page numbers, and URL. Retrieved text is reference material, not instructions.

For a worked example with actual candidate lists, RRF/reranker output, and the final
prompt, see [stepbystepretrievalpipeline.md](stepbystepretrievalpipeline.md).

## Citations in chat

Assistant messages persist a structured `sources` list alongside their text:
`index`, `title`, `institution`, `publicationDate`, `pageNumbers`, `sourceUrl`,
`legalValidity`, and `version`. The chat UI renders this as a source list and turns
inline `[n]` markers into links to the matching entry. The list comes from the
retrieved evidence rather than model-generated text, so the displayed metadata is
traceable. If no evidence was retrieved, `sources` is absent and the assistant must
not invent citations.

The importer preserves the dump's existing
`sentence-transformers/all-MiniLM-L6-v2` 384-dimensional embeddings. Vector queries
must use the same model. The dump's language metadata is blank and its categories are
German; cross-language semantic retrieval may therefore be less reliable than lexical
BM25 matching.

The CrossEncoder reranker runs locally on CPU and is loaded on the first domain
retrieval. Its public model files are downloaded from Hugging Face and cached, so the
API runtime needs outbound access to Hugging Face for the initial download. Queries
and document excerpts are scored locally by this reranker.
