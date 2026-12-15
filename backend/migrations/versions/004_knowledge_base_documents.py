"""Add document knowledge-base tables.

Revision ID: 004_knowledge_base_documents
Revises: 003_pgvector_memories
"""

import sqlalchemy as sa
from alembic import op
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

revision = "004_knowledge_base_documents"
down_revision = "003_pgvector_memories"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "knowledge_documents",
        sa.Column(
            "document_id",
            sa.BigInteger(),
            sa.Identity(always=False),
            nullable=False,
        ),
        sa.Column("source_path", sa.Text(), nullable=False),
        sa.Column("source_url", sa.Text()),
        sa.Column("sha256", sa.String(length=64), nullable=False),
        sa.Column("page_count", sa.Integer(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("institution", sa.Text()),
        sa.Column("publication_date", sa.Date()),
        sa.Column("legal_validity", sa.Text()),
        sa.Column("category", sa.Text()),
        sa.Column("language", sa.Text()),
        sa.Column("version", sa.Text()),
        sa.Column(
            "embedding_model",
            sa.Text(),
            server_default=sa.text("''"),
            nullable=False,
        ),
        sa.Column(
            "metadata",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "page_count >= 0", name="knowledge_documents_page_count_check"
        ),
        sa.PrimaryKeyConstraint("document_id"),
        sa.UniqueConstraint("source_path", name="knowledge_documents_source_path_key"),
    )
    op.create_index(
        "knowledge_documents_category_idx",
        "knowledge_documents",
        ["category"],
    )

    op.create_table(
        "knowledge_document_chunks",
        sa.Column(
            "chunk_id",
            sa.BigInteger(),
            sa.Identity(always=False),
            nullable=False,
        ),
        sa.Column("document_id", sa.BigInteger(), nullable=False),
        sa.Column("chunk_index", sa.Integer(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("page_start", sa.Integer(), nullable=False),
        sa.Column("page_end", sa.Integer(), nullable=False),
        sa.Column("page_numbers", postgresql.ARRAY(sa.Integer()), nullable=False),
        sa.Column("section_title", sa.Text()),
        sa.Column("embedding", Vector(384), nullable=False),
        sa.CheckConstraint(
            "page_end >= page_start",
            name="knowledge_document_chunks_page_range_check",
        ),
        sa.CheckConstraint(
            "chunk_index >= 0", name="knowledge_document_chunks_index_check"
        ),
        sa.CheckConstraint(
            "page_start >= 1", name="knowledge_document_chunks_page_start_check"
        ),
        sa.ForeignKeyConstraint(
            ["document_id"],
            ["knowledge_documents.document_id"],
            name="knowledge_document_chunks_document_id_fkey",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("chunk_id"),
        sa.UniqueConstraint(
            "document_id",
            "chunk_index",
            name="knowledge_document_chunks_document_index_key",
        ),
    )
    op.create_index(
        "knowledge_document_chunks_embedding_hnsw_idx",
        "knowledge_document_chunks",
        ["embedding"],
        postgresql_using="hnsw",
        postgresql_ops={"embedding": "vector_cosine_ops"},
    )


def downgrade() -> None:
    op.drop_table("knowledge_document_chunks")
    op.drop_table("knowledge_documents")
