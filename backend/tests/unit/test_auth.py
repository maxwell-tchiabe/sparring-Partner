from types import SimpleNamespace
from unittest.mock import Mock

from ai_companion.core import auth


def test_valid_keycloak_token_returns_sub(monkeypatch):
    signing_key = Mock(return_value=SimpleNamespace(key="public-key"))
    decode = Mock(return_value={"sub": "keycloak-user"})
    monkeypatch.setattr(auth._jwk_client, "get_signing_key_from_jwt", signing_key)
    monkeypatch.setattr(auth.jwt, "decode", decode)

    assert auth.verify_token("valid-token") == "keycloak-user"


def test_wrong_audience_is_rejected(monkeypatch):
    signing_key = Mock(return_value=SimpleNamespace(key="public-key"))
    decode = Mock(side_effect=__import__("jwt").InvalidAudienceError())
    monkeypatch.setattr(auth._jwk_client, "get_signing_key_from_jwt", signing_key)
    monkeypatch.setattr(auth.jwt, "decode", decode)

    assert auth.verify_token("wrong-audience-token") is None
