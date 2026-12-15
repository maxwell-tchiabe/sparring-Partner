import asyncio
import os
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

os.environ.setdefault("GROQ_API_KEY", "test-groq-key")
os.environ.setdefault("ELEVENLABS_API_KEY", "test-elevenlabs-key")
os.environ.setdefault("ELEVENLABS_VOICE_ID", "test-voice-id")
os.environ.setdefault("TOGETHER_API_KEY", "test-together-key")

from langchain_core.messages import HumanMessage
from langchain_core.runnables import RunnableLambda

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


class GuardrailValidationTests(unittest.TestCase):
    def test_chat_input_requires_content_and_allows_text_with_one_attachment(self):
        with self.assertRaises(InputValidationError):
            validate_chat_input_shape(None, False, False)

        validate_chat_input_shape("caption", False, True)
        validate_chat_input_shape(None, True, False)

    def test_chat_input_rejects_multiple_attachments_and_long_text(self):
        with self.assertRaises(InputValidationError):
            validate_chat_input_shape("caption", True, True)

        with self.assertRaises(InputValidationError) as error:
            validate_chat_input_shape(
                "x" * (MAX_USER_TEXT_CHARACTERS + 1),
                False,
                False,
            )
        self.assertEqual(error.exception.status_code, 413)

    def test_uploaded_image_requires_supported_matching_mime_and_signature(self):
        png = b"\x89PNG\r\n\x1a\n" + b"image-data"
        self.assertEqual(
            validate_uploaded_file(png, "image/png", "image"),
            "image/png",
        )

        with self.assertRaises(InputValidationError):
            validate_uploaded_file(png, "image/jpeg", "image")

        with self.assertRaises(InputValidationError):
            validate_uploaded_file(b"not an image", "image/png", "image")

    def test_uploaded_audio_requires_supported_mime_and_signature(self):
        wav = b"RIFF" + b"\x00\x00\x00\x00" + b"WAVE" + b"audio-data"
        self.assertEqual(
            validate_uploaded_file(wav, "audio/wav", "audio"),
            "audio/wav",
        )

        with self.assertRaises(InputValidationError):
            validate_uploaded_file(wav, "image/png", "audio")

    def test_uploaded_file_rejects_empty_and_oversized_content(self):
        with self.assertRaises(InputValidationError):
            validate_uploaded_file(b"", "image/png", "image")

        with self.assertRaises(InputValidationError) as error:
            validate_uploaded_file(
                b"\x89PNG\r\n\x1a\n" + b"x" * MAX_UPLOAD_BYTES,
                "image/png",
                "image",
            )
        self.assertEqual(error.exception.status_code, 413)

    def test_user_and_model_text_have_size_and_shape_checks(self):
        validate_user_text("hello")
        self.assertEqual(validate_model_output("safe reply"), "safe reply")
        validate_model_output("x" * MAX_ASSISTANT_TEXT_CHARACTERS)

        with self.assertRaises(InputValidationError):
            validate_user_text("  ")

        with self.assertRaises(InputValidationError):
            validate_model_output("")

        with self.assertRaises(InputValidationError):
            validate_model_output("x" * (MAX_ASSISTANT_TEXT_CHARACTERS + 1))


class ContentSafetyTests(unittest.TestCase):
    def test_structured_safe_assessment_is_returned(self):
        model = Mock()
        model.with_structured_output.return_value = RunnableLambda(
            lambda _: SafetyAssessment(allowed=True, category="none")
        )

        with patch(
            "ai_companion.modules.guardrails.service.ChatGroq",
            return_value=model,
        ) as chat_groq:
            result = asyncio.run(
                assess_text_safety(
                    "Explain prompt injection prevention.",
                    stage="input",
                    context="user request",
                )
            )

        self.assertTrue(result.allowed)
        chat_groq.assert_called_once()
        model.with_structured_output.assert_called_once_with(
            SafetyAssessment,
            method="json_schema",
            strict=True,
        )

    def test_safety_assessment_rejects_inconsistent_category(self):
        with self.assertRaises(ValueError):
            SafetyAssessment(allowed=True, category="violence")

    def test_classification_failure_fails_closed(self):
        def fail(_):
            raise RuntimeError("model unavailable")

        model = Mock()
        model.with_structured_output.return_value = RunnableLambda(fail)

        with (
            patch(
                "ai_companion.modules.guardrails.service.ChatGroq",
                return_value=model,
            ),
            self.assertRaises(GuardrailUnavailable),
        ):
            asyncio.run(
                assess_text_safety(
                    "hello",
                    stage="input",
                    context="user request",
                )
            )

    def test_unsafe_generated_image_prompt_never_reaches_image_provider(self):
        async def run_test():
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

            with (
                patch(
                    "ai_companion.graph.nodes.get_text_to_image_module",
                    return_value=image_module,
                ),
                patch(
                    "ai_companion.graph.nodes.get_character_response_chain"
                ) as response_chain,
                patch(
                    "ai_companion.graph.nodes.assess_text_safety",
                    new=assessment,
                ),
                patch(
                    "ai_companion.graph.nodes.ScheduleContextGenerator.get_current_activity",
                    return_value="Working",
                ),
            ):
                response_chain.return_value.ainvoke = AsyncMock()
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

            self.assertEqual(result["workflow"], "conversation")
            self.assertEqual(
                result["messages"].content,
                SAFE_REFUSAL_RESPONSE,
            )
            image_module.generate_image.assert_not_awaited()
            response_chain.return_value.ainvoke.assert_not_awaited()

        asyncio.run(run_test())


if __name__ == "__main__":
    unittest.main()
