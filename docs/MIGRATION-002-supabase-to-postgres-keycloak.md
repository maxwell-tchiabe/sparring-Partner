# MIGRATION-002: Supabase to PostgreSQL + Keycloak

## Scope

This migration replaces Supabase database/auth usage with PostgreSQL and Keycloak OIDC.

## Implemented changes

- SQLAlchemy async repositories and Alembic schema migrations replace Supabase.
- Keycloak validates RS256 access tokens through issuer/audience/JWKS checks.
- Next.js Auth.js provides the Keycloak login session and refreshes tokens.
- Browser API traffic uses `/api/proxy/*`; FastAPI receives Bearer tokens.
- Legacy Supabase code and backend cookie-session routes were removed.
- Docker Compose adds PostgreSQL and Keycloak for local/staging use.

## Environment

Backend:
- `DATABASE_URL`
- `DATABASE_POOL_SIZE`
- `DATABASE_MAX_OVERFLOW`
- `KEYCLOAK_ISSUER`
- `KEYCLOAK_AUDIENCE`

Frontend:
- `AUTH_SECRET`
- `AUTH_KEYCLOAK_ID`
- `AUTH_KEYCLOAK_SECRET`
- `AUTH_KEYCLOAK_ISSUER`
- `AUTH_URL`
- `BACKEND_URL`

## Cutover

Configure the Keycloak realm, deploy PostgreSQL, run `uv run alembic upgrade head`, promote the Auth.js frontend, and then remove legacy Supabase secrets from infrastructure.
