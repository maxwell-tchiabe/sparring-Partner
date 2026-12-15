from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from ai_companion.core.exceptions import SpeechToTextError, TextToSpeechError
from ai_companion.modules.speech.speech_to_text import SpeechToText
from ai_companion.modules.speech.text_to_speech import TextToSpeech


def _text_to_speech_service():
    service = object.__new__(TextToSpeech)
    service._client = SimpleNamespace(
        text_to_speech=SimpleNamespace(convert=Mock(return_value=[b"audio-", b"data"]))
    )
    return service


def _speech_to_text_service():
    transcription = Mock(return_value="hello world")
    service = object.__new__(SpeechToText)
    service._client = SimpleNamespace(
        audio=SimpleNamespace(transcriptions=SimpleNamespace(create=transcription))
    )
    return service, transcription


async def test_synthesize_returns_combined_audio_chunks():
    service = _text_to_speech_service()

    result = await service.synthesize("hello")

    assert result == b"audio-data"
    service._client.text_to_speech.convert.assert_called_once()


async def test_synthesize_rejects_empty_text():
    service = _text_to_speech_service()
    with pytest.raises(ValueError):
        await service.synthesize("   ")


async def test_synthesize_wraps_client_errors():
    service = _text_to_speech_service()
    service._client.text_to_speech.convert.side_effect = RuntimeError("offline")

    with pytest.raises(TextToSpeechError):
        await service.synthesize("hello")


async def test_transcribe_returns_client_transcription():
    service, transcription = _speech_to_text_service()

    result = await service.transcribe(b"wav-data")

    assert result == "hello world"
    transcription.assert_called_once()
    assert transcription.call_args.kwargs["model"] == "whisper-large-v3-turbo"


async def test_transcribe_uses_extension_for_validated_media_type():
    service, transcription = _speech_to_text_service()

    await service.transcribe(b"webm-data", media_type="audio/webm")

    audio_file = transcription.call_args.kwargs["file"]
    assert audio_file.name.endswith(".webm")
    audio_file.close()


async def test_transcribe_rejects_empty_audio():
    service, _ = _speech_to_text_service()
    with pytest.raises(ValueError):
        await service.transcribe(b"")


async def test_transcribe_wraps_client_errors():
    service, transcription = _speech_to_text_service()
    transcription.side_effect = RuntimeError("offline")

    with pytest.raises(SpeechToTextError):
        await service.transcribe(b"wav-data")
