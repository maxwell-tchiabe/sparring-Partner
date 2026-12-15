from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock

import ai_companion.modules.dashboard.service as dashboard_service
from ai_companion.modules.dashboard.service import DashboardService


async def test_get_stats_calculates_vocab_sessions_grammar_and_activity(monkeypatch):
    session = SimpleNamespace(id="session-1")
    user_message = SimpleNamespace(
        sender="user",
        content=SimpleNamespace(text="Hello world hello"),
        timestamp=datetime.now(UTC).isoformat(),
    )
    assistant_message = SimpleNamespace(
        sender="assistant",
        content=SimpleNamespace(text="Hi there"),
        timestamp=datetime.now(UTC).isoformat(),
    )

    database = SimpleNamespace(
        get_chat_sessions=AsyncMock(return_value=[session]),
        get_messages=AsyncMock(return_value=[user_message, assistant_message]),
        get_user_learning_errors=AsyncMock(return_value=[{"category": "Grammar"}]),
    )
    monkeypatch.setattr(dashboard_service, "db", database)

    stats = await DashboardService.get_stats("user-1")

    assert stats.vocabulary.learned == 2
    assert stats.conversations.completed == 1
    assert stats.grammarScore.current == 0
    assert stats.weeklyProgress.daysActive == 1


async def test_get_insights_returns_onboarding_insight_without_errors(monkeypatch):
    database = SimpleNamespace(get_user_learning_errors=AsyncMock(return_value=[]))
    monkeypatch.setattr(dashboard_service, "db", database)

    insights = await DashboardService.get_insights("user-1")

    assert len(insights) == 1
    assert insights[0].type == "improvement"


async def test_get_insights_uses_most_common_error_category(monkeypatch):
    database = SimpleNamespace(
        get_user_learning_errors=AsyncMock(
            return_value=[
                {"category": "Grammar"},
                {"category": "Grammar"},
                {"category": "Vocabulary"},
            ]
        )
    )
    monkeypatch.setattr(dashboard_service, "db", database)

    insights = await DashboardService.get_insights("user-1")

    assert len(insights) == 2
    assert "Grammar" in insights[0].content
