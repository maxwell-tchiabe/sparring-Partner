from uuid import UUID

from sqlalchemy import delete, func, select, update

from ai_companion.database.session import AsyncSessionLocal
from ai_companion.database.tables import Badge as BadgeRow
from ai_companion.database.tables import ChatSession as ChatSessionRow
from ai_companion.database.tables import LearningError as LearningErrorRow
from ai_companion.database.tables import Message as MessageRow
from ai_companion.models.chat_session import ChatSession
from ai_companion.models.message import Message


class PostgresRepository:
    async def save_message(self, message: Message) -> Message:
        async with AsyncSessionLocal() as session, session.begin():
            row = MessageRow(
                id=UUID(message.id),
                session_id=UUID(message.session_id),
                sender=message.sender,
                content=message.content.model_dump(by_alias=False),
                timestamp=message.timestamp,
                audio=message.audio,
                image=message.image,
                pdf=message.pdf,
            )
            session.add(row)

            if message.sender == "user":
                count = await session.scalar(select(func.count()).select_from(MessageRow).where(MessageRow.session_id == UUID(message.session_id)))
                if count == 1:
                    title = message.content.text[:30]
                    if len(message.content.text) > 30:
                        title += "..."
                    await session.execute(update(ChatSessionRow).where(ChatSessionRow.id == UUID(message.session_id)).values(title="".join(c for c in title if c.isprintable())))

            await session.flush()
            return Message(
                id=str(row.id), session_id=str(row.session_id), sender=row.sender,
                content=row.content, timestamp=row.timestamp, audio=row.audio,
                image=row.image, pdf=row.pdf,
            )

    async def get_messages(self, session_id: str, limit: int = 50) -> list[Message]:
        async with AsyncSessionLocal() as session:
            result = await session.execute(select(MessageRow).where(MessageRow.session_id == UUID(session_id)).order_by(MessageRow.timestamp.asc()).limit(limit))
            return [self._message(row) for row in result.scalars().all()]

    async def get_message(self, message_id: str) -> Message | None:
        async with AsyncSessionLocal() as session:
            row = await session.get(MessageRow, UUID(message_id))
            return self._message(row) if row else None

    async def create_chat_session(self, chat_session: ChatSession) -> ChatSession:
        async with AsyncSessionLocal() as session:
            row = ChatSessionRow(id=UUID(chat_session.id), title=chat_session.title, created_at=chat_session.created_at, user_id=chat_session.user_id)
            session.add(row)
            await session.commit()
            await session.refresh(row)
            return ChatSession(id=str(row.id), title=row.title, created_at=row.created_at, user_id=row.user_id)

    async def get_chat_sessions(self, user_id: str | None = None, limit: int = 50) -> list[ChatSession]:
        async with AsyncSessionLocal() as session:
            statement = select(ChatSessionRow).order_by(ChatSessionRow.created_at.desc()).limit(limit)
            if user_id:
                statement = statement.where(ChatSessionRow.user_id == user_id)
            result = await session.execute(statement)
            return [ChatSession(id=str(row.id), title=row.title, created_at=row.created_at, user_id=row.user_id) for row in result.scalars().all()]

    async def get_chat_session(self, session_id: str) -> ChatSession | None:
        async with AsyncSessionLocal() as session:
            row = await session.get(ChatSessionRow, UUID(session_id))
            return ChatSession(id=str(row.id), title=row.title, created_at=row.created_at, user_id=row.user_id) if row else None

    async def update_chat_session(self, session_id: str, update_data: dict) -> bool:
        async with AsyncSessionLocal() as session:
            result = await session.execute(update(ChatSessionRow).where(ChatSessionRow.id == UUID(session_id)).values(**update_data))
            await session.commit()
            return result.rowcount > 0

    async def delete_chat_session(self, session_id: str) -> bool:
        async with AsyncSessionLocal() as session:
            result = await session.execute(delete(ChatSessionRow).where(ChatSessionRow.id == UUID(session_id)))
            await session.commit()
            return result.rowcount > 0

    async def get_user_badges(self, user_id: str) -> list[dict]:
        async with AsyncSessionLocal() as session:
            result = await session.execute(select(BadgeRow).where(BadgeRow.user_id == user_id).order_by(BadgeRow.earned_at.desc()))
            return [{"id": str(row.id), "name": row.name, "description": row.description, "earnedAt": row.earned_at, "icon": row.icon} for row in result.scalars().all()]

    async def save_badge(self, badge_data: dict) -> dict:
        async with AsyncSessionLocal() as session:
            row = BadgeRow(
                id=UUID(str(badge_data.get("id", UUID(int=0)))),
                user_id=badge_data["user_id"], name=badge_data["name"],
                description=badge_data["description"], earned_at=badge_data.get("earnedAt") or badge_data.get("earned_at"), icon=badge_data["icon"],
            )
            session.add(row)
            await session.commit()
            return {"id": str(row.id), "name": row.name, "description": row.description, "earnedAt": row.earned_at, "icon": row.icon}

    async def get_user_learning_errors(self, user_id: str, limit: int = 20) -> list[dict]:
        async with AsyncSessionLocal() as session:
            result = await session.execute(select(LearningErrorRow).where(LearningErrorRow.user_id == user_id).order_by(LearningErrorRow.timestamp.desc()).limit(limit))
            return [{"id": str(row.id), "timestamp": row.timestamp, "category": row.category, "detail": row.detail, "correction": row.correction, "session_id": str(row.session_id) if row.session_id else None} for row in result.scalars().all()]

    async def save_learning_error(self, error_data: dict) -> dict:
        async with AsyncSessionLocal() as session:
            session_id = error_data.get("session_id")
            row = LearningErrorRow(
                id=UUID(str(error_data.get("id", UUID(int=0)))), user_id=error_data["user_id"],
                timestamp=error_data.get("timestamp"), category=error_data["category"],
                detail=error_data["detail"], correction=error_data["correction"],
                session_id=UUID(str(session_id)) if session_id else None,
            )
            session.add(row)
            await session.commit()
            return {"id": str(row.id), "timestamp": row.timestamp, "category": row.category, "detail": row.detail, "correction": row.correction, "session_id": str(row.session_id) if row.session_id else None}

    async def get_message_count(self, user_id: str) -> int:
        async with AsyncSessionLocal() as session:
            statement = select(func.count(MessageRow.id)).join(ChatSessionRow, MessageRow.session_id == ChatSessionRow.id).where(ChatSessionRow.user_id == user_id)
            return await session.scalar(statement) or 0

    @staticmethod
    def _message(row: MessageRow) -> Message:
        return Message(id=str(row.id), session_id=str(row.session_id), sender=row.sender, content=row.content, timestamp=row.timestamp, audio=row.audio, image=row.image, pdf=row.pdf)


db = PostgresRepository()
