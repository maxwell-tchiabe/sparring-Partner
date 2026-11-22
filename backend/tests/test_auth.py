import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

os.environ.setdefault("GROQ_API_KEY", "test-groq-key")
os.environ.setdefault("ELEVENLABS_API_KEY", "test-elevenlabs-key")
os.environ.setdefault("ELEVENLABS_VOICE_ID", "test-voice-id")
os.environ.setdefault("TOGETHER_API_KEY", "test-together-key")
os.environ.setdefault("QDRANT_URL", "http://localhost:6333")
os.environ.setdefault("QDRANT_API_KEY", "test-qdrant-key")

from ai_companion.core.auth import verify_token


class AuthTests(unittest.TestCase):
    @patch("ai_companion.core.auth.jwt.decode")
    @patch("ai_companion.core.auth._jwk_client.get_signing_key_from_jwt")
    def test_valid_keycloak_token_returns_sub(self, signing_key, decode):
        signing_key.return_value = SimpleNamespace(key="public-key")
        decode.return_value = {"sub": "keycloak-user"}

        self.assertEqual(verify_token("valid-token"), "keycloak-user")

    @patch("ai_companion.core.auth.jwt.decode")
    @patch("ai_companion.core.auth._jwk_client.get_signing_key_from_jwt")
    def test_wrong_audience_is_rejected(self, signing_key, decode):
        signing_key.return_value = SimpleNamespace(key="public-key")
        decode.side_effect = __import__("jwt").InvalidAudienceError()

        self.assertIsNone(verify_token("wrong-audience-token"))


if __name__ == "__main__":
    unittest.main()
