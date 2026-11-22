# Migration Plan: Supabase → PostgreSQL + Keycloak + Auth.js

Status: implemented
Scope: `backend/` and `frontend/`
Supersedes for storage/auth: `docs/MIGRATION-001-mongodb-to-supabase.md` (kept as history)

## Decisions

| Question | Decision |
|---|---|
| Migration scope | Full exit from Supabase: database **and** auth |
| Identity provider | Keycloak (OIDC), hosted on the VPS behind Traefik for staging **and** production |
| Frontend auth | Auth.js (NextAuth v5) with the Keycloak provider |
| Browser → API auth | BFF proxy route in Next.js; the browser never holds the Keycloak access token |
| Postgres hosting | Docker container on the VPS (staging); Cloud SQL for Cloud Run (production) |
| Data access layer | SQLAlchemy 2.0 async + asyncpg + Alembic |
| Existing data | None — start with an empty database |
| Existing user accounts | None — users re-register in Keycloak |

Consequences: no data copy step, no user-ID remapping. Keycloak `sub` (UUID) becomes the
`user_id` stored in `chat_sessions`, `badges`, and `learning_errors`. `user_id` stays `TEXT`.

## Target architecture

```
Browser ──► Next.js (Vercel) ──► Keycloak (OIDC, VPS/Traefik)
                 │                      ▲
                 │  Auth.js session     │ login / signup / reset / Google
                 └──► FastAPI (Cloud Run / VPS) ──► Postgres (Cloud SQL / Docker)
                              └── JWKS verification of Keycloak access tokens
```

- The browser only talks to Next.js. `/api/proxy/*` attaches the Bearer token server-side.
- FastAPI validates Keycloak JWTs (RS256, JWKS, issuer + audience). No cookies.
- `/api/auth/*` endpoints on the backend become dead code and are removed.

## Sequencing note

Backend and frontend auth cannot flip in separate deploys without breaking logins.
PR 3 therefore introduces **temporary dual verification** (Keycloak RS256 *or* legacy
Supabase HS256). PR 5 removes the Supabase fallback once the frontend is live on Keycloak.

---

## PR 1 — Postgres data layer (auth untouched)

Goal: backend reads/writes Postgres while still accepting Supabase JWTs. This PR is safe
to land independently.

### Files

- `backend/pyproject.toml`
  - Add: `sqlalchemy[asyncio]`, `asyncpg`, `alembic`
  - Remove: `supabase`, `motor`, `pymongo` (the last two are already dead)
  - Regenerate `backend/uv.lock`
- `backend/src/ai_companion/database/session.py` (new)
  - `create_async_engine(settings.DATABASE_URL, pool_pre_ping=True, pool_size=settings.DATABASE_POOL_SIZE, max_overflow=settings.DATABASE_MAX_OVERFLOW)`
  - `async_sessionmaker`
  - Engine `dispose()` in a FastAPI `lifespan` in `main.py`
- `backend/src/ai_companion/database/tables.py` (new)
  - SQLAlchemy 2.0 `Mapped` models: `ChatSession`, `Message`, `Badge`, `LearningError`
  - UUID primary keys, `messages.content` as `JSONB`, `TIMESTAMPTZ` timestamps
  - `messages.session_id` FK with `ON DELETE CASCADE`
  - Indexes from `docs/MIGRATION-001-mongodb-to-supabase.md`
- `backend/src/ai_companion/database/repository.py` (new)
  - Same method names and same `db` singleton as `SupabaseManager`:
    `save_message`, `get_messages`, `get_message`, `create_chat_session`,
    `get_chat_sessions`, `get_chat_session`, `update_chat_session`,
    `delete_chat_session`, `get_user_badges`, `save_badge`,
    `get_user_learning_errors`, `save_learning_error`, `get_message_count`
  - Import changes only in `interfaces/api/routes.py:22` and
    `modules/dashboard/service.py:9`
  - Keep the attribute name `db` — tests patch `routes.db` and `service.db`
- `backend/alembic.ini` + `backend/migrations/` (new)
  - Async `env.py` reading `settings.DATABASE_URL`
  - Initial revision creating the four tables
- `backend/src/ai_companion/settings.py`
  - Add `DATABASE_URL`, `DATABASE_POOL_SIZE`, `DATABASE_MAX_OVERFLOW`
  - Keep `SUPABASE_JWT_SECRET` until PR 3
- `backend/docker-compose.yml`
  - Add `postgres:16-alpine` with volume + healthcheck
  - Pass `DATABASE_URL` to `api`
  - Remove the leftover `MONGO_URI`
- `backend/.env.example`, `.github/actions/setup-test-environment/action.yml`
  - Add a dummy `DATABASE_URL`

### Behavior fixes included

- Truly async DB calls (removes blocking `supabase-py` calls inside `async def`)
- `get_message_count` → a single `JOIN … COUNT(*)` instead of N+1
- `delete_chat_session` → rely on `ON DELETE CASCADE`
- `save_message` + first-message title update in one transaction
- `Message.timestamp` / `ChatSession.created_at` / `earned_at`: convert models from `str`
  to `datetime` (asyncpg returns `datetime`); FastAPI serializes

### Acceptance

- `alembic upgrade head` creates all four tables
- `uvx ruff check src tests` and `uvx mypy src tests` pass
- Unit + integration tests pass with the updated env block
- With a Supabase token: create session, send text message, list messages, dashboard
  endpoints all work against local Postgres

---

## PR 2 — Keycloak infrastructure

### Files

- `backend/keycloak/realm-export.json` (new)
  - Realm `sparring`
  - Client `sparring-web`: public, PKCE, redirect URIs
    `http://localhost:3000/api/auth/callback/keycloak`, staging and production Vercel URLs
  - Client `sparring-api`: bearer-only
  - **Audience mapper** on `sparring-web` adding `sparring-api` to `aud` — Keycloak's
    default audience is `account`, so without this backend audience validation fails
- Realm settings: registration enabled, verify email, SMTP, Google identity provider,
  password policy, access token ~5 min, refresh-token rotation
- `backend/docker-compose.yml`
  - `keycloak` 26.x, `start-dev`, `KC_DB=postgres`, separate `keycloak` database,
    `--import-realm` with the realm JSON mounted
- `backend/docker-compose.staging.yml`
  - `keycloak` with `start --optimized`, `KC_HOSTNAME=https://auth.${DOMAIN_NAME}`,
    `KC_PROXY_HEADERS=xforwarded`, `KC_HTTP_ENABLED=true`
  - Traefik router for `auth.${DOMAIN_NAME}`

### Acceptance

- Realm imports on first boot
- Login page reachable locally (`http://localhost:8080`)
- A test token decodes with the expected `sub`, `iss`, and `aud: sparring-api`

---

## PR 3 — Backend auth switch (dual-accept, Bearer-only)

### Files

- `backend/src/ai_companion/core/auth.py`
  - `pyjwt[crypto]` + cached `PyJWKClient(${KEYCLOAK_ISSUER}/protocol/openid-connect/certs)`
  - `algorithms=["RS256"]`, `issuer=`, `audience=`
  - Keep the `verify_token(token) -> str | None` contract so `main.py` middleware and the
    slowapi key function (`get_user_identifier`) are unchanged
  - Temporary legacy HS256 fallback using `SUPABASE_JWT_SECRET`
- `backend/src/ai_companion/settings.py`
  - Add `KEYCLOAK_ISSUER`, `KEYCLOAK_AUDIENCE`
  - Keep `SUPABASE_JWT_SECRET` only for the fallback
- `backend/src/ai_companion/interfaces/api/main.py`
  - `AuthMiddleware`: accept the `Authorization: Bearer` header (cookie branch can stay
    until PR 5)
- `backend/tests/test_auth.py` (new)
  - Mock JWKS: valid, expired, wrong audience, wrong issuer, legacy fallback

### Acceptance

- A Keycloak access token authenticates
- A Supabase token still authenticates during the transition
- `/metrics`, `/api/health`, `/docs`, `/openapi.json` remain public

---

## PR 4 — Next.js Auth.js + BFF proxy

### Files

- `frontend/package.json`
  - Add `next-auth@5`, remove `@supabase/supabase-js`
  - Delete `frontend/src/lib/supabase.ts`
- `frontend/src/auth.ts` (new)
  - Keycloak provider, JWT session strategy
  - `jwt` callback stores `access_token` / `refresh_token` / `expires_at` and refreshes
    against Keycloak's token endpoint
  - `session` callback exposes only `user.id` / email
- `frontend/src/app/api/auth/[...nextauth]/route.ts` (new)
- `frontend/src/app/api/proxy/[...path]/route.ts` (new)
  - `auth()` → 401 when there is no token
  - Forward method, body, and content type to `BACKEND_URL` with
    `Authorization: Bearer …`; stream the response back
  - `export const runtime = 'nodejs'`, `export const dynamic = 'force-dynamic'`
- `frontend/src/services/api.ts`
  - Base URL becomes `/api/proxy`
  - Remove `getAuthHeaders` / `isSupabaseConfigured`
  - Adjust `credentials` usage (same-origin proxy no longer needs it)
- `frontend/src/contexts/AuthContext.tsx`
  - Wrapper over `useSession`, keeping the existing surface
  - `signInWithGoogle` → `signIn('keycloak', { kc_idp_hint: 'google' })`
- `frontend/src/proxy.ts`
  - Auth.js middleware wrapper instead of the `sb-access-token` check
  - Same public-path allowlist
- `/signup`, `/reset-password`
  - Redirect to Keycloak's hosted registration / forgot-password flows (or `kc_action`);
    custom forms removed
- `frontend/src/app/privacy/page.tsx`
  - Cookie text → Auth.js session cookie
- Env
  - Add `AUTH_SECRET`, `AUTH_KEYCLOAK_ID`, `AUTH_KEYCLOAK_SECRET`,
    `AUTH_KEYCLOAK_ISSUER`, `AUTH_URL`, server-only `BACKEND_URL`
  - Remove `NEXT_PUBLIC_SUPABASE_*`

### Acceptance

- Login / logout / token refresh via Keycloak
- `proxy.ts` gate redirects unauthenticated users and keeps public paths open
- All chat, session, and dashboard calls work through `/api/proxy`
- No Supabase code left in the frontend
- `npx tsc --noEmit` passes

---

## PR 5 — Cleanup, deploy, CI, docs

### Backend cleanup

- Remove the legacy HS256 fallback, `SUPABASE_JWT_SECRET`, `COOKIE_DOMAIN`
- Delete `interfaces/api/auth.py` and the `/api/auth/*` entries in `public_prefixes`
- Remove `clean_env_var` if unused

### Deploy

- `.github/workflows/deploy-backend.yaml`, `backend/cloudbuild.yaml`
  - Secrets become `DATABASE_URL`, `KEYCLOAK_ISSUER`, `KEYCLOAK_AUDIENCE`
  - Cloud Run: `--add-cloudsql-instances=PROJECT:REGION:INSTANCE`
  - DSN over the Unix socket:
    `postgresql+asyncpg://user:pass@/db?host=/cloudsql/PROJECT:REGION:INSTANCE`
  - Keep the pool small (~5 + overflow 2) because `max-instances=5`
- `backend/Dockerfile`
  - Copy `alembic.ini` and `migrations/` into the image (today only `src/` is copied),
    otherwise the migration job cannot run from the same image
- Migrations run as a deploy step (staging CI job / `gcloud run jobs execute`), never at
  app startup
- `backend/docker-compose.staging.yml`
  - `postgres` + `keycloak` volumes, healthchecks, `pg_dump` backup cron
- Vercel env: Auth.js variables + `BACKEND_URL`
- Keycloak redirect URIs include Vercel preview URLs (wildcard `https://*.vercel.app/*`
  or a fixed preview domain)

### CI

- Dummy `DATABASE_URL` / `KEYCLOAK_*` in `.github/actions/setup-test-environment/action.yml`
- Optional Postgres service container running `alembic upgrade head` and
  `tests/test_repository.py`

### Docs

- New `docs/MIGRATION-002-supabase-to-postgres-keycloak.md` (ticket format like
  MIGRATION-001)
- Update `SPEC.md` (§2 auth, §3 API surface, §6 storage, §8 config, §9 deploy)
- Update `AGENTS.md` (env/auth gotchas, remove Supabase notes)
- Update root `README.md` and `docs/GCP-SETUP.md`

---

## Cutover

1. Merge PR 1–3 (backend accepts both token types; frontend still on Supabase)
2. Deploy PR 2 infra; create realm, SMTP, Google IdP
3. Deploy PR 4 to a Vercel preview; test login + full chat flow against staging
4. Promote the frontend to production and verify
5. Merge PR 5; delete Supabase secrets
6. Keep the Supabase project read-only until production has been stable for a week

Rollback: revert the offending commit and restore the previous env/secrets. The new
database is empty, so there is no data loss to recover.

## Risks

- **Vercel 4.5 MB request-body limit** on the BFF: audio/image uploads to `/api/chat` may
  exceed it. Default mitigation: compress/resize images client-side and cap audio length.
  If that is not acceptable, add a short-lived upload-token endpoint so binary uploads go
  directly to FastAPI.
- **Traefik rate limiting** keys on client IP; through the BFF all traffic arrives from
  Vercel. Remove the `/api/chat` Traefik limiter and rely on slowapi (keyed on JWT `sub`),
  or forward/trust `X-Forwarded-For`.
- **Auth.js v5 + Next 16 `proxy.ts`**: the middleware wrapper is the least predictable
  piece — verify the export shape early.
- **Keycloak is a critical-path service**: cache JWKS; an outage blocks new logins but
  cached keys keep existing tokens verifiable.
- **Emails** (verification/reset) now depend on realm SMTP — new operational responsibility.
- **Fresh accounts**: every existing user must re-register; announce before cutover.

## Verification commands

```powershell
# backend/
uv sync --frozen
uvx ruff check src tests
uvx mypy src tests
$env:PYTHONPATH="src"; uv run python -m unittest discover -s tests -v
uv run alembic upgrade head

# frontend/
npx tsc --noEmit
```
