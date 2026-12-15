import base64
import logging
from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from ai_companion.core.exceptions import ImageToTextError, TextToImageError
from ai_companion.modules.image.image_to_text import ImageToText
from ai_companion.modules.image.text_to_image import TextToImage


def _image_to_text_service():
    create_completion = Mock(
        return_value=SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="a cat"))]
        )
    )
    service = object.__new__(ImageToText)
    service._client = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create_completion))
    )
    service.logger = logging.getLogger(__name__)
    return service, create_completion


def _text_to_image_service():
    response = SimpleNamespace(
        data=[SimpleNamespace(b64_json=base64.b64encode(b"image-bytes").decode())]
    )
    generate = Mock(return_value=response)
    service = object.__new__(TextToImage)
    service._together_client = SimpleNamespace(
        images=SimpleNamespace(generate=generate)
    )
    service.logger = logging.getLogger(__name__)
    return service, generate


async def test_analyze_image_sends_base64_image_and_returns_description():
    service, create_completion = _image_to_text_service()

    result = await service.analyze_image(b"image-bytes")

    assert result == "a cat"
    request = create_completion.call_args.kwargs
    image_url = request["messages"][0]["content"][1]["image_url"]["url"]
    assert image_url.endswith(base64.b64encode(b"image-bytes").decode())
    assert "describe what you see" in request["messages"][0]["content"][0]["text"]


async def test_analyze_image_uses_validated_media_type():
    service, create_completion = _image_to_text_service()

    await service.analyze_image(b"image-bytes", media_type="image/png")

    image_url = create_completion.call_args.kwargs["messages"][0]["content"][1][
        "image_url"
    ]["url"]
    assert image_url.startswith("data:image/png;base64,")


async def test_analyze_image_wraps_empty_image_error():
    service, _ = _image_to_text_service()
    with pytest.raises(ImageToTextError):
        await service.analyze_image(b"")


async def test_generate_image_decodes_generated_image():
    service, generate = _text_to_image_service()

    result = await service.generate_image("a sunset")

    assert result == b"image-bytes"
    generate.assert_called_once()
    assert generate.call_args.kwargs["prompt"] == "a sunset"


async def test_generate_image_rejects_empty_prompt():
    service, _ = _text_to_image_service()
    with pytest.raises(ValueError):
        await service.generate_image("  ")


async def test_generate_image_wraps_client_errors():
    service, generate = _text_to_image_service()
    generate.side_effect = RuntimeError("offline")

    with pytest.raises(TextToImageError):
        await service.generate_image("a sunset")
