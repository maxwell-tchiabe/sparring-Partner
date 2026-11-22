import logging
import uuid
from datetime import UTC, datetime

from langchain_core.messages import BaseMessage
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field

from ai_companion.core.helpers import clean_env_var
from ai_companion.core.prompts import MEMORY_ANALYSIS_PROMPT
from ai_companion.modules.memory.long_term.vector_store import get_vector_store
from ai_companion.settings import settings


class MemoryAnalysis(BaseModel):
    """Result of analyzing a message for memory-worthy content."""

    is_important: bool = Field(
        ...,
        description="Whether the message is important enough to be stored as a memory",
    )
    formatted_memory: str | None = Field(
        ..., description="The formatted memory to be stored"
    )


class MemoryManager:
    """Manager class for handling long-term memory operations."""

    def __init__(self):
        self.vector_store = get_vector_store()
        self.logger = logging.getLogger(__name__)
        self.llm = ChatGroq(
            model=clean_env_var(settings.SMALL_TEXT_MODEL_NAME),
            api_key=clean_env_var(settings.GROQ_API_KEY),
            temperature=0.1,
            max_retries=2,
        ).with_structured_output(
            MemoryAnalysis,
            method="json_schema",
            strict=True,
        )

    async def _analyze_memory(self, message: str) -> MemoryAnalysis:
        """Analyze a message to determine importance and format if needed."""
        prompt = MEMORY_ANALYSIS_PROMPT.format(message=message)
        return await self.llm.ainvoke(prompt)

    async def extract_and_store_memories(
        self, message: BaseMessage, user_id: str
    ) -> None:
        """Extract important information from a message and store in vector store."""
        if message.type != "human":
            return

        # Analyze the message for importance and formatting
        analysis = await self._analyze_memory(message.content)
        if analysis.is_important and analysis.formatted_memory:
            # Check if similar memory exists
            similar = await self.vector_store.find_similar_memory(
                analysis.formatted_memory, user_id=user_id
            )
            if similar:
                # Skip storage if we already have a similar memory
                self.logger.info(
                    f"Similar memory already exists: '{analysis.formatted_memory}'"
                )
                return

            # Store new memory
            self.logger.info(f"Storing new memory: '{analysis.formatted_memory}'")
            await self.vector_store.store_memory(
                text=analysis.formatted_memory,
                user_id=user_id,
                metadata={
                    "id": str(uuid.uuid4()),
                    "timestamp": datetime.now(UTC).isoformat(),
                },
            )

    async def get_relevant_memories(self, context: str, user_id: str) -> list[str]:
        """Retrieve relevant memories based on the current context."""
        memories = await self.vector_store.search_memories(
            context, user_id=user_id, k=settings.MEMORY_TOP_K
        )
        if memories:
            for memory in memories:
                self.logger.debug(
                    f"Memory: '{memory.text}' (score: {memory.score:.2f})"
                )
        return [memory.text for memory in memories]

    def format_memories_for_prompt(self, memories: list[str]) -> str:
        """Format retrieved memories as bullet points."""
        if not memories:
            return ""
        return "\n".join(f"- {memory}" for memory in memories)


def get_memory_manager() -> MemoryManager:
    """Get a MemoryManager instance."""
    return MemoryManager()
