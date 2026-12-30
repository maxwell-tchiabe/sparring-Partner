# AGENTS.md

Two independent apps in one repo — no workspace tooling ties them together:
- `backend/` — Python 3.12 + uv + FastAPI (package `ai_companion`, src layout)
- `frontend/` — Next.js 16 / React 19 (App Router, `src/` dir)

Install, run, and verify each separately. Dev machine is Windows/PowerShell.

**`SPEC.md` (repo root) describes the system as implemented** — auth, API surface,
chat lifecycle, agent graph, storage, frontend routes, config, deploy, tests. Read it
before changing behaviour, and update it in the same change when behaviour changes.
This file (`AGENTS.md`) holds commands and operational gotchas; `SPEC.md` is the
architecture reference.

## Backend commands (run in `backend/`)

```powershell
uv sync --frozen            # install deps (uv.lock is the source of truth)
uvx ruff check src tests    # lint — no ruff config in repo, rules are ruff defaults
uvx mypy src tests          # typecheck — only config: ignore_missing_imports = true
$env:PYTHONPATH="src"; uv run pytest tests/unit/test_helpers.py -q
$env:PYTHONPATH="src"; uv run pytest tests/unit -q
$env:PYTHONPATH="src"; uv run pytest tests/integration -q
$env:PYTHONPATH="src"; uv run pytest -q                    # full suite
```

- Backend tests use pytest assertions, fixtures, and pytest-asyncio. `PYTHONPATH=src` is
  required (CI sets it in `.github/actions/setup-test-environment/action.yml`).
- `backend/tests/conftest.py` sets isolated fake settings before test modules import the
  application, so tests do not depend on local credentials or `backend/.env`.
- Backend tests are grouped under `backend/tests/unit/` and `backend/tests/integration/`.
- CI order (`.github/workflows/deploy-vps-staging.yaml`): `ruff` + `mypy` → pytest unit tests →
  integration tests (`backend/tests/integration/`) → Trivy image scan (`trivy.yaml` at
  repo root, fails on CRITICAL/HIGH). Mirror this order before pushing to `staging`.

## Frontend commands (run in `frontend/`)

```powershell
bun install --frozen-lockfile
bun run dev      # dev server on :3000
bun test         # Jest unit tests + Playwright E2E tests
bun run test:unit
bunx playwright install chromium  # one-time local browser setup
bun run test:e2e
bunx tsc --noEmit # typecheck — this is the only working static check
```

- `bun run lint` (`next lint`) is **broken on Next 16** — it fails with an "Invalid
  project directory" error. Don't treat it as a signal; use `tsc --noEmit`.
- Unit tests use Jest with jsdom/React Testing Library and enforce 90% statement,
  branch, function, and line coverage across the core frontend contexts, API
  service, shared utilities, timer hook, and shared notification/loading UI.
  Presentation pages and browser-only integration clients are covered separately
  or excluded from this unit-coverage denominator. E2E tests use Playwright with
  a locally generated Auth.js test session and a mock backend; they do not require
  Keycloak credentials or a running backend. CI runs both suites as required
  checks. Prettier config lives at `frontend/.prettierrc`.
- New package deps are rare; `bun.lock` must stay in sync and is the source of truth.

## Architecture gotchas

- **API entrypoint:** `backend/src/ai_companion/interfaces/api/main.py` → uvicorn on
  port **8080**; routers: `routes.py` (chat) and `dashboard.py`.
- **Auth is BFF-based:** Next.js Auth.js holds the Keycloak session server-side and the `/api/proxy`
  route forwards a Bearer access token to FastAPI. The Next.js route gate is `frontend/src/proxy.ts` (Next 16 renamed
  middleware to `proxy.ts` — do not add `middleware.ts`). The backend gate is
  `AuthMiddleware` in `main.py` with a `public_prefixes` allowlist: any new
  unauthenticated endpoint (health checks, callbacks) **must be added there** or it
  returns 401.
- **Storage:** PostgreSQL via SQLAlchemy/Alembic (chat, dashboard data, pgvector
  long-term memory); SQLite short-term memory / LangGraph checkpointer
  (`/app/data/memory.db` in the container).
- **Frontend → backend URL:** same-origin `/api/proxy`, with server-only `BACKEND_URL`
  (default `http://localhost:8080`). Exception: `frontend/src/lib/webrtc-client.ts` hardcodes
  `http://localhost:8080/webrtc/offer` (no backend route for it exists yet).
- **Model calls** go through LangChain/LangGraph (`backend/src/ai_companion/graph/`)
  with providers Groq, Together, ElevenLabs; model names are settings fields in
  `backend/src/ai_companion/settings.py`.

## Deploy / infra (from `.github/workflows/`)

- Push to `main` + `backend/**` → Cloud Run (`deploy-backend.yaml`).
- Push to `staging` + `backend/**` or `frontend/**` → backend and frontend checks,
  commit-SHA Docker images to GHCR, then SSH/SCP to the VPS running
  `docker-compose.staging.yml` + `docker-compose.monitoring.yml` (Grafana/Prometheus/Loki/Tempo
  configs under `backend/monitoring/`). Staging Compose runs Alembic migrations before
  starting the API and serves the frontend through Traefik on HTTPS.
- Staging requires private `/opt/sparring-partner/.env`, `.env.api`, and `.env.frontend`
  files plus the GitHub Actions secret `VPS_SSH_FINGERPRINT`; copy settings from
  `backend/.env.staging.example`, `backend/.env.api.example`, and
  `frontend/.env.staging.example`. Set `FRONTEND_DOMAIN` and `MONITORING_DOMAIN` to
  DNS names pointing to the VPS, and update the `sparring-web` Keycloak client
  callback URL to
  `https://<FRONTEND_DOMAIN>/api/auth/callback/keycloak`. Public ingress is limited to
  TCP 80/443. Restrict SSH to trusted admin/VPN sources; do not
  expose 5432, 8080, 3000, 2375, 3100, 3200, 4317, 9090, 9093, or 9101. Grafana
  binds to VPS loopback on 3000 and is publicly routed through Traefik at
  `https://MONITORING_DOMAIN`; require Grafana login and keep anonymous access and
  self-registration disabled.
- Production Cloud Run migrations remain manual: run `uv run alembic upgrade head`
  before deploying schema-dependent backend changes.
- PRs to `main` and pushes to `main` → Vercel preview/prod for `frontend/`.
- Local full stack: `cd backend; docker-compose up --build` (API, PostgreSQL/pgvector,
  Keycloak; migrations run automatically before the API), then `cd frontend; bun run dev`.
  Env setup for GCP: `docs/GCP-SETUP.md`.

## Other notes

- Backend Dockerfile copies `src/` to `/app/` root — imports inside the image resolve
  `ai_companion` directly from `/app`, unlike local dev where it's `backend/src`.
- `.agent/` (local agent skills) is gitignored; `AGENTS.md` is not.
- Useful docs: `SPEC.md` (system as implemented — keep it current),
  `docs/MIGRATION-002-supabase-to-postgres-keycloak.md` (PostgreSQL + Keycloak migration),
  `docs/explain-monitoring.md`, mermaid diagrams in `docs/`.
