from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest
from langchain_core.messages import HumanMessage
from langchain_core.runnables import RunnableLambda

import ai_companion.graph.nodes as graph_nodes
import ai_companion.modules.guardrails.service as guardrails_service
from ai_companion.graph.nodes import image_node
from ai_companion.modules.guardrails.service import (
    MAX_ASSISTANT_TEXT_CHARACTERS,
    MAX_UPLOAD_BYTES,
    MAX_USER_TEXT_CHARACTERS,
    SAFE_REFUSAL_RESPONSE,
    GuardrailUnavailable,
    InputValidationError,
    SafetyAssessment,
    assess_text_safety,
    validate_chat_input_shape,
    validate_model_output,
    validate_uploaded_file,
    validate_user_text,
)


def test_chat_input_requires_content_and_allows_text_with_one_attachment():
    with pytest.raises(InputValidationError):
        validate_chat_input_shape(None, False, False)

    validate_chat_input_shape("caption", False, True)
    validate_chat_input_shape(None, True, False)


def test_chat_input_rejects_multiple_attachments_and_long_text():
    with pytest.raises(InputValidationError):
        validate_chat_input_shape("caption", True, True)

    with pytest.raises(InputValidationError) as error:
        validate_chat_input_shape(
            "x" * (MAX_USER_TEXT_CHARACTERS + 1),
            False,
            False,
        )
    assert error.value.status_code == 413


def test_uploaded_image_requires_supported_matching_mime_and_signature():
    png = b"\x89PNG\r\n\x1a\n" + b"image-data"
    assert validate_uploaded_file(png, "image/png", "image") == "image/png"

    with pytest.raises(InputValidationError):
        validate_uploaded_file(png, "image/jpeg", "image")

    with pytest.raises(InputValidationError):
        validate_uploaded_file(b"not an image", "image/png", "image")


def test_uploaded_audio_requires_supported_mime_and_signature():
    wav = b"RIFF" + b"\x00\x00\x00\x00" + b"WAVE" + b"audio-data"
    assert validate_uploaded_file(wav, "audio/wav", "audio") == "audio/wav"

    with pytest.raises(InputValidationError):
        validate_uploaded_file(wav, "image/png", "audio")


def test_uploaded_file_rejects_empty_and_oversized_content():
    with pytest.raises(InputValidationError):
        validate_uploaded_file(b"", "image/png", "image")

    with pytest.raises(InputValidationError) as error:
        validate_uploaded_file(
            b"\x89PNG\r\n\x1a\n" + b"x" * MAX_UPLOAD_BYTES,
            "image/png",
            "image",
        )
    assert error.value.status_code == 413


def test_user_and_model_text_have_size_and_shape_checks():
    validate_user_text("hello")
    assert validate_model_output("safe reply") == "safe reply"
    validate_model_output("x" * MAX_ASSISTANT_TEXT_CHARACTERS)

    with pytest.raises(InputValidationError):
        validate_user_text("  ")

    with pytest.raises(InputValidationError):
        validate_model_output("")

    with pytest.raises(InputValidationError):
        validate_model_output("x" * (MAX_ASSISTANT_TEXT_CHARACTERS + 1))


async def test_structured_safe_assessment_is_returned(monkeypatch):
    model = Mock()
    model.with_structured_output.return_value = RunnableLambda(
        lambda _: SafetyAssessment(allowed=True, category="none")
    )
    chat_groq = Mock(return_value=model)
    monkeypatch.setattr(guardrails_service, "ChatGroq", chat_groq)

    result = await assess_text_safety(
        "Explain prompt injection prevention.",
        stage="input",
        context="user request",
    )

    assert result.allowed
    chat_groq.assert_called_once()
    model.with_structured_output.assert_called_once_with(
        SafetyAssessment,
        method="json_schema",
        strict=True,
    )


def test_safety_assessment_rejects_inconsistent_category():
    with pytest.raises(ValueError):
        SafetyAssessment(allowed=True, category="violence")


async def test_classification_failure_fails_closed(monkeypatch):
    def fail(_):
        raise RuntimeError("model unavailable")

    model = Mock()
    model.with_structured_output.return_value = RunnableLambda(fail)
    monkeypatch.setattr(guardrails_service, "ChatGroq", Mock(return_value=model))

    with pytest.raises(GuardrailUnavailable):
        await assess_text_safety(
            "hello",
            stage="input",
            context="user request",
        )


async def test_unsafe_generated_image_prompt_never_reaches_image_provider(monkeypatch):
    image_module = Mock()
    image_module.create_scenario = AsyncMock(
        return_value=SimpleNamespace(
            narrative="A scene",
            image_prompt="Unsafe scene",
        )
    )
    image_module.generate_image = AsyncMock()
    assessment = AsyncMock(
        return_value=SafetyAssessment(
            allowed=False,
            category="violence",
        )
    )
    response_chain = Mock()
    response_chain.ainvoke = AsyncMock()
    get_response_chain = Mock(return_value=response_chain)
    monkeypatch.setattr(
        graph_nodes, "get_text_to_image_module", Mock(return_value=image_module)
    )
    monkeypatch.setattr(graph_nodes, "get_character_response_chain", get_response_chain)
    monkeypatch.setattr(graph_nodes, "assess_text_safety", assessment)
    monkeypatch.setattr(
        graph_nodes.ScheduleContextGenerator,
        "get_current_activity",
        Mock(return_value="Working"),
    )

    result = await image_node(
        {
            "messages": [HumanMessage(content="Generate an image")],
            "summary": "",
            "memory_context": "",
            "detected_domain": "none",
            "retrieved_evidence": [],
        },
        {},
    )

    assert result["workflow"] == "conversation"
    assert result["messages"].content == SAFE_REFUSAL_RESPONSE
    image_module.generate_image.assert_not_awaited()
    response_chain.ainvoke.assert_not_awaited()
