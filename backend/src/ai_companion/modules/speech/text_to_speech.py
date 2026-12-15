import os
from typing import Any, ClassVar

from ai_companion.core.exceptions import TextToSpeechError
from ai_companion.core.helpers import clean_env_var
from ai_companion.settings import settings

MAX_TTS_TEXT_CHARACTERS = 5000


class TextToSpeech:
    """A class to handle text-to-speech conversion using ElevenLabs."""

    # Required environment variables
    REQUIRED_ENV_VARS: ClassVar[list[str]] = [
        "ELEVENLABS_API_KEY",
        "ELEVENLABS_VOICE_ID",
    ]

    def __init__(self):
        """Initialize the TextToSpeech class and validate environment variables."""
        self._validate_env_vars()
        self._client: Any | None = None

    def _validate_env_vars(self) -> None:
        """Validate that all required environment variables are set."""
        missing_vars = [var for var in self.REQUIRED_ENV_VARS if not os.getenv(var)]
        if missing_vars:
            raise ValueError(
                f"Missing required environment variables: {', '.join(missing_vars)}"
            )

    @property
    def client(self) -> Any:
        """Get or create ElevenLabs client instance using singleton pattern."""
        if self._client is None:
            from elevenlabs import ElevenLabs

            self._client = ElevenLabs(api_key=clean_env_var(settings.ELEVENLABS_API_KEY))
        return self._client

    async def synthesize(self, text: str) -> bytes:
        """Convert text to speech using ElevenLabs.

        Args:
            text: Text to convert to speech

        Returns:
            bytes: Audio data

        Raises:
            ValueError: If the input text is empty or too long
            TextToSpeechError: If the text-to-speech conversion fails
        """
        if not text.strip():
            raise ValueError("Input text cannot be empty")

        if len(text) > MAX_TTS_TEXT_CHARACTERS:
            raise ValueError(
                f"Input text exceeds maximum length of {MAX_TTS_TEXT_CHARACTERS} characters"
            )

        try:
            audio_generator = self.client.text_to_speech.convert(
                text=text,
                voice_id=clean_env_var(settings.ELEVENLABS_VOICE_ID),
                model_id=settings.TTS_MODEL_NAME,
                output_format="mp3_44100_128",
            )

            # Convert generator to bytes
            audio_bytes = b"".join(audio_generator)
            if not audio_bytes:
                raise TextToSpeechError("Generated audio is empty")

            return audio_bytes

        except Exception as e:
            raise TextToSpeechError(
                f"Text-to-speech conversion failed: {e!s}"
            ) from e
