import jwt
from jwt import PyJWKClient, PyJWTError
from jwt.exceptions import PyJWKClientError

from ai_companion.settings import settings

_jwk_client = PyJWKClient(
    settings.KEYCLOAK_JWKS_URL
    or f"{settings.KEYCLOAK_ISSUER.rstrip('/')}/protocol/openid-connect/certs",
    cache_keys=True,
)


def verify_token(token: str) -> str | None:
    try:
        signing_key = _jwk_client.get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=settings.KEYCLOAK_ISSUER,
            audience=settings.KEYCLOAK_AUDIENCE,
        )
        user_id = payload.get("sub")
        return str(user_id) if user_id else None
    except (PyJWTError, PyJWKClientError):
        return None
