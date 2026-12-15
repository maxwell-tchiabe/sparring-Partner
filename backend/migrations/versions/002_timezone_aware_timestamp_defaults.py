"""Use timezone-aware timestamp defaults.

Revision ID: 002_timezone_timestamp_defaults
Revises: 001_initial_postgres
"""
import sqlalchemy as sa
from alembic import op

revision = "002_timezone_timestamp_defaults"
down_revision = "001_initial_postgres"
branch_labels = None
depends_on = None


_TIMESTAMP_COLUMNS = (
    ("chat_sessions", "created_at"),
    ("messages", "timestamp"),
    ("badges", "earned_at"),
    ("learning_errors", "timestamp"),
)


def upgrade() -> None:
    for table_name, column_name in _TIMESTAMP_COLUMNS:
        op.alter_column(
            table_name,
            column_name,
            server_default=sa.text("now()"),
        )


def downgrade() -> None:
    for table_name, column_name in _TIMESTAMP_COLUMNS:
        op.alter_column(
            table_name,
            column_name,
            server_default=sa.text("timezone('utc', now())"),
        )
