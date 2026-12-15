import os

os.environ.update(
    {
        "DATABASE_URL": "postgresql+asyncpg://postgres:postgres@localhost:5432/sparring",
        "KEYCLOAK_ISSUER": "http://localhost:8081/realms/sparring",
        "KEYCLOAK_AUDIENCE": "sparring-api",
        "ENVIRONMENT": "production",
        "GROQ_API_KEY": "test-groq-key",
        "ELEVENLABS_API_KEY": "test-elevenlabs-key",
        "ELEVENLABS_VOICE_ID": "test-voice-id",
        "TOGETHER_API_KEY": "test-together-key",
    }
)
