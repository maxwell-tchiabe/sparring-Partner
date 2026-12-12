import uuid
from datetime import UTC, datetime
from typing import Literal

from pydantic import AliasGenerator, BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class KnowledgeSource(BaseModel):
    """A retrieved knowledge-base source cited by an assistant message."""
    model_config = ConfigDict(
        alias_generator=AliasGenerator(
            validation_alias=to_camel,
            serialization_alias=to_camel,
        ),
        populate_by_name=True
    )

    index: int
    title: str
    institution: str | None = None
    publication_date: str | None = None
    page_numbers: list[int] = Field(default_factory=list)
    source_url: str | None = None
    legal_validity: str | None = None
    version: str | None = None


class MessageContent(BaseModel):
    """Content of a message."""
    model_config = ConfigDict(
        alias_generator=AliasGenerator(
            validation_alias=to_camel,
            serialization_alias=to_camel,
        ),
        populate_by_name=True
    )

    type: Literal["conversation", "audio", "image", "pdf"]
    text: str
    audioFile: bytes | None = None
    imageFile: bytes | None = None
    pdfUrl: str | None = None
    sources: list[KnowledgeSource] | None = None


class Message(BaseModel):
    """Message model for PostgreSQL storage."""
    model_config = ConfigDict(
        alias_generator=AliasGenerator(
            validation_alias=to_camel,
            serialization_alias=to_camel,
        ),
        populate_by_name=True,
        arbitrary_types_allowed=True
    )

    # PostgreSQL stores ids as UUIDs
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    sender: Literal["user", "assistant"]
    content: MessageContent
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))
    audio: str | None = None
    image: str | None = None
    pdf: str | None = None