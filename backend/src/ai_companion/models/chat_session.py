import uuid
from datetime import UTC, datetime

from pydantic import BaseModel, ConfigDict, Field


class ChatSession(BaseModel):
    """Chat session model for PostgreSQL storage."""
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        populate_by_name=True
    )    
    # PostgreSQL stores ids as UUIDs
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    user_id: str