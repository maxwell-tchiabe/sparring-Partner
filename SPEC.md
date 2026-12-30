# Specification — EvoChat / sparring-Partner

AI companion platform: Python/FastAPI backend (`backend/`) and Next.js frontend
(`frontend/`). This file describes the system **as implemented**; where the root
`README.md` disagreements, the code wins. Verification commands live in
`AGENTS.md`.

## 1. Systems

| System | Tech | Entry point |
|---|---|---|
| API | FastAPI, Python 3.12, uv | `backend/src/ai_companion/interfaces/api/main.py` (uvicorn, port 8080) |
| Agent | LangGraph + LangChain (Groq, Together, ElevenLabs) | `backend/src/ai_companion/graph/graph.py` |
| Web | Next.js 16 App Router, React 19 | `frontend/src/app/` |
| Auth provider | Keycloak (OIDC, JWT RS256) | `backend/src/ai_companion/core/auth.py` |

## 2. Authentication

- Keycloak issues OIDC access tokens; FastAPI verifies RS256 signatures through JWKS,
  issuer, and audience (`sparring-api`), taking `sub` as the identity.
- **Token transport is the Next.js BFF**: Auth.js stores the Keycloak tokens server-side.
- The `sparring` Keycloak theme brands login and account pages; fresh realm imports
  select it for both. Existing realms are not overwritten by realm import and need
  both themes selected in Realm settings → Themes.
- `AuthMiddleware` in `main.py` accepts only `Authorization: Bearer`.
  On success it sets `request.state.user_id`; handlers must take identity from there.
- Paths in `public_prefixes` (`/api/health`, `/docs`, `/metrics`, …) bypass auth.
  Adding to this list is an auth bypass.

**Known gap (accepted):** the four `/api/dashboard/*` endpoints take `user_id` in the
path and do not compare it to the authenticated user — a logged-in user can read
another user's dashboard. The code comments this as a deliberate TODO.

## 3. API surface

All routes require auth except those in `public_prefixes`. Session-mutating routes
load the session and check `session.user_id == request.state.user_id` (403 on
mismatch).

| Method & path | Purpose |
|---|---|
| `POST /api/chat-sessions` | Create session (default title "New Chat Session") |
| `GET /api/chat-sessions` | List caller's sessions (DB layer default: 50, not exposed as a query param) |
| `PATCH /api/chat-sessions/{id}` | Rename (only `title` is an allowed field) |
| `DELETE /api/chat-sessions/{id}` | Delete session + messages |
| `POST /api/chat` | Send message; multipart form: `session_id` + one of `message` / `audio` / `image` |
| `GET /api/messages/{session_id}` | Message history (audio/image returned as base64) |
| `GET /api/health` | Health check (public) |
| `GET /api/dashboard/{stats,insights,badges,errors}/{user_id}` | Dashboard data (see known gap) |
| `POST/GET/DELETE /api/auth/session`, `GET /api/auth/me` | Cookie session lifecycle |

`POST /api/chat` is the core endpoint (see §4). Rate limiting uses `slowapi`, keyed
on the JWT subject when present, otherwise client IP (`get_user_identifier` in
`routes.py`).

- New chat sessions start with the title `New Chat Session`.
- After the first user/assistant exchange, the backend uses the existing Groq chat
  model to generate a 3-8 word title from both messages and persists it.
- If title generation or persistence fails, the chat response succeeds with a
  concise fallback title derived from the first user message.

## 4. Chat request lifecycle

1. Verify session ownership; 400 if no input supplied.
2. Normalize input:
   - `audio` → Whisper STT (`speech_to_text`); transcript becomes both display text
     and LLM input; original audio is base64-persisted on the user message.
   - `image` → vision model describes the image (`image_to_text`); the description
     + user caption become the LLM input; raw image base64-persisted.
   - `message` → passed through.
3. Persist the user message (`sender="user"`, `content.type` = `conversation`/`audio`/`image`).
4. Run the LangGraph agent with the authenticated `user_id`, `AsyncSqliteSaver` as
   checkpointer, `thread_id` = `session_id` — so **conversation state is per chat session** in SQLite
   (`settings.SHORT_TERM_MEMORY_DB_PATH`, `/app/data/memory.db` in the container).
5. Classify the latest user intent using recent conversation context. For finance,
    financing, real-estate, or related tax/legal topics, retrieve document evidence
    using HyDE + original-query BM25 + HyDE vector search + RRF + original-query
    reranking. Other topics skip document retrieval.
6. Read back final state: `workflow` field selects response type
   (`conversation` | `audio` | `image`); for `audio` the `audio_buffer` (bytes or
   BytesIO) is base64-encoded, for `image` the file at `image_path` is read and
   base64-encoded.
7. Persist the assistant message; attach the numbered `retrieved_evidence` entries as
   `content.sources` so citations are traceable to retrieval, then queue
   `DashboardService.process_message_for_dashboard` as a FastAPI `BackgroundTasks`
   job (badges, error/insight analysis).
   If this is the first exchange and the session still has its default title, generate
   a 3-8 word title from the first user and assistant messages and persist it. On
   generation failure, persist a concise fallback from the first user message.
8. Return message JSON (`_id`, `timestamp`, `sender`, `session_id`, `content`, `audio`, `image`).
   The response includes `session_title` when the first exchange successfully updates
   the chat session title.
   Assistant `content.sources` contains `index`, `title`, `institution`,
   `publicationDate`, `pageNumbers`, `sourceUrl`, `legalValidity`, and `version`.
   The frontend renders a source list under the message and links inline `[n]`
   citations to the matching entry.

### Chat guardrails

- The backend is authoritative; the frontend mirrors these checks for immediate
  feedback. Text input and speech transcripts are limited to 10,000 characters,
  assistant text to 8,000 characters, and each upload to 10 MiB.
- One audio or image attachment is allowed per request, optionally with a text
  caption. Images must be JPEG, PNG, or WebP with a matching file signature.
  Audio MIME types are allowlisted and checked against file signatures; the
  validated format is retained when sending audio to transcription. PDFs are not
  supported by the chat endpoint.
- The Groq small text model classifies user text, captions, speech transcripts,
  image descriptions, assistant responses, and generated-image prompts/descriptions
  using structured safety assessments. Image prompts are checked before generation;
  generated images are described and checked before they are returned.
- Disallowed input receives a safe refusal without invoking the chat graph. The
  message text may remain in history, but blocked audio/image binaries are not
  persisted. Unsafe assistant text is replaced with a refusal before persistence
  or return, and audio synthesis happens only after text moderation.
- Deterministic validation failures return 400 or 413. If safety classification
  cannot be completed, the endpoint fails closed with a retryable 503 response.

## 5. Agent graph

Defined in `graph/graph.py`, state in `graph/state.py` (`AICompanionState` extends
LangGraph `MessagesState`; extra keys include `summary`, `workflow`, `audio_buffer`,
`image_path`, `current_activity`, `apply_activity`, `memory_context`,
`detected_domain`, and `retrieved_evidence`).

```
START → memory_extraction_node → router_node → domain_detection_node
      → context_injection_node → memory_injection_node → knowledge_retrieval_node
      → {select_workflow} → conversation | image | audio node
      → {should_summarize_conversation} → summarize_conversation_node | END
```

- `memory_extraction_node` extracts long-term memories from the latest user message,
  scoped to the authenticated user.
- `router_node` decides the `workflow`; `context_injection_node` adds schedule/current
  activity; `memory_injection_node` adds retrieved long-term memories to the prompt.
- `domain_detection_node` uses structured LLM output and recent conversation context
  to detect finance/investing, financing/mortgages, real-estate, and tax/legal topics.
  `knowledge_retrieval_node` skips other topics; for detected domains it performs
  HyDE, BM25 over the original query, vector search over the hypothetical passage,
  Reciprocal Rank Fusion, and reranking against the original query. Retrieved
  excerpts and citation metadata are passed to Ava's system prompt as untrusted
  reference evidence (the section is omitted for non-domain turns); without matches,
  the assistant must not invent citations. The in-process BM25 index refreshes after
  `KNOWLEDGE_BASE_INDEX_TTL_SECONDS` (default 300, `<= 0` disables refresh), and the
  node degrades to empty evidence when the latest message is not usable text or HyDE
  returns nothing.
- Summarization triggers when the checkpointed message count exceeds
  `TOTAL_MESSAGES_SUMMARY_TRIGGER` (20): the summarize node extends the running
  `summary` and deletes all but the last `TOTAL_MESSAGES_AFTER_SUMMARY` (5)
  messages (`nodes.py`).
- The graph is compiled per request with the SQLite checkpointer; the module-level
  `graph` (no checkpointer) exists only for LangGraph Studio.

## 6. Storage

| Data | Store | Location |
|---|---|---|
| Sessions, messages, dashboard data | PostgreSQL | SQLAlchemy: `database/repository.py`; migrations: `migrations/` |
| Conversation checkpoints / short-term | SQLite via `langgraph-checkpoint-sqlite` | `/app/data/memory.db` (Cloud Run in-memory volume; local `backend/short_term_memory/`) |
| Long-term memories | PostgreSQL + pgvector, embedded with sentence-transformers | `long_term_memories` table; vectors are user-scoped and searched by cosine distance |
| Domain knowledge base | PostgreSQL + pgvector | Alembic-managed `knowledge_documents` and `knowledge_document_chunks`; existing 384-dimensional vectors are imported from the external SQL dump |

PostgreSQL tables: `chat_sessions (id, title, created_at, user_id)`,
`messages (id, session_id FK cascade, sender check user|assistant, content jsonb,
timestamp, audio, image, pdf)`.

## 7. Frontend

- Route gate: `frontend/src/proxy.ts` (Next 16 middleware). Public paths: `/`,
  `/login`, `/signup`, `/contact`, `/reset-password`, `/terms`, `/privacy`,
  `/impressum`. Missing Auth.js session or failed Keycloak token refresh →
  redirect to `/login?redirectTo=…`. Authenticated users are signed out and
  redirected to `/login` after 10 minutes without browser activity (pointer,
  keyboard, touch, wheel, or scroll input) while the frontend is open. API
  requests that receive `401` also redirect to login.
- Pages: `/` (landing), `/login`, `/signup`, `/reset-password`, `/chat`,
  `/chat/[sessionId]`, `/dashboard`, `/admin`, `/voice`, `/upgrade`, legal pages.
- API base: `NEXT_PUBLIC_API_BASE_URL` (fallback `http://localhost:8080`), used in
  `src/services/api.ts` and `src/services/auth.ts`. Exception: `src/lib/webrtc-client.ts`
  hardcodes `http://localhost:8080/webrtc/offer` — **no matching backend route exists**
  (frontend WebRTC calling a not-yet-implemented endpoint).
- Auth state: `src/contexts/AuthContext.tsx` wraps Auth.js `useSession`;
  login flows run through `/api/auth/[...nextauth]` and Keycloak.
  Keycloak access tokens are refreshed by the Auth.js JWT callback when they are
  within 60 seconds of expiry. If refresh is missing or fails, the session is
  treated as expired and the user is signed out to `/login`. The checked-in realm
  export sets access-token lifetime to 5 minutes and SSO idle timeout to 30 minutes;
  the frontend 10-minute inactivity timeout is independent of those Keycloak values.
  Auth.js session `maxAge` is not overridden, so its default JWT lifetime still
  applies outside the active frontend idle timer. Access and refresh tokens remain
  inside the encrypted, HttpOnly Auth.js JWT cookie; `/api/auth/session` removes
  the access token from its public response. The backend proxy refreshes the
  server-side session and forwards the access token only as a Bearer token to FastAPI.

## 8. Configuration

Backend settings (`settings.py`, pydantic-settings, reads `backend/.env`; all listed
secrets are required at import — see `backend/.env.example`):
`DATABASE_URL`, `KEYCLOAK_ISSUER`, `KEYCLOAK_AUDIENCE`, `GROQ_API_KEY`,
`ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `TOGETHER_API_KEY`, plus `ENVIRONMENT`.

Model defaults: `openai/gpt-oss-20b` (main and small),
`whisper-large-v3-turbo` (STT), `eleven_multilingual_v2` (TTS),
`FLUX.1-schnell-Free` (text-to-image), `llama-4-scout-17b-16e-instruct`
(image-to-text).

## 9. Deployment & observability

- **Production backend**: push to `main` touching `backend/**` → Docker image to GCP
  Artifact Registry → Cloud Run (`sparring-partner`, port 8080, 4Gi, secrets from
  Secret Manager, in-memory volume mounted at `/app/data`). Cloud Run migrations
  remain an explicit pre-deploy `alembic upgrade head` operation.
- **Staging**: push to `staging` touching `backend/**` or `frontend/**` → ruff + mypy,
  pip-audit, backend unit + integration tests, and frontend typecheck + unit tests →
  API and standalone Next.js frontend images to GHCR with both `staging` and commit-SHA
  tags → Trivy scans (fail on CRITICAL/HIGH, config `trivy.yaml`) →
  SSH/SCP to VPS running `docker-compose.staging.yml` and
  `docker-compose.monitoring.yml`. Deployment requires the commit-SHA tag, verifies
  Compose resolves to both app images, and checks the running API and frontend containers
  use their pulled image IDs; the migration service must succeed before the new API starts.
  The frontend is served by Traefik over HTTPS and reaches the API over the private
  Compose network. Keycloak starts without `--optimized` so its PostgreSQL
  configuration supplied by Compose is applied during startup. Infrastructure images
  also receive non-blocking Trivy reports.
  Third-party workflow actions are pinned to commit SHAs; VPS SSH/SCP requires the
  `VPS_SSH_FINGERPRINT` Actions secret.
- Staging Compose interpolation secrets belong in `/opt/sparring-partner/.env` on the
  VPS; the API receives its provider/auth settings from `/opt/sparring-partner/.env.api`,
  while the frontend receives Auth.js/Keycloak settings from
  `/opt/sparring-partner/.env.frontend`. Templates are `backend/.env.staging.example`,
  `backend/.env.api.example`, and `frontend/.env.staging.example`. PostgreSQL admin,
  application, and Keycloak roles are separate; an idempotent provisioning job
  transfers existing application/Keycloak object ownership before migrations.
- Only Traefik ports 80/443 are host-published. PostgreSQL and application traffic
  are not host-published; PostgreSQL is isolated on an internal data network and
  Prometheus reaches API metrics only on the private monitoring network. Grafana
  binds to `127.0.0.1:3000` for SSH-tunnel access and is also routed publicly through
  Traefik at `https://MONITORING_DOMAIN` with Let's Encrypt TLS. Grafana login is
  required; anonymous access and self-registration are disabled. The host/provider
  firewall remains external to Compose. The staging API CORS
  configuration and Keycloak realm template include both
  `https://evochat.maxwelltbtech.com` and
  `https://sparring-partner-frontend.vercel.app`; their exact Keycloak callback
  paths are `/api/auth/callback/keycloak`.
- Existing persistent PostgreSQL volumes do not adopt a new `POSTGRES_PASSWORD`
  from Compose; keep the current database-admin password in `.env` until it is
  changed inside PostgreSQL. Keycloak and Grafana bootstrap passwords likewise do
  not rotate existing accounts. The staging realm import does not update an
  already-imported realm, so add both frontend domains and their exact callback
  paths to the existing `sparring-web` client through the Keycloak admin console.
- **Local Compose**: the one-shot migration service applies pending Alembic revisions
  before the API starts; a migration failure blocks API startup.
- The finance/property SQL dump is external to Git. Import it separately in local and
  staging using the secure procedure in `docs/FINANCE-KNOWLEDGE-BASE.md`; it is not
  transferred by the deployment workflow.
- **Frontend**: staging uses the standalone Next.js image on the VPS; Vercel remains
  preview on PR to `main` and production on push to `main`.
- **Observability**: Prometheus `/metrics`, OpenTelemetry → Tempo (10% trace
  sampling, endpoint `tempo:4317`), Loki + Promtail logs through a restricted
  Docker-socket proxy, Grafana dashboards — configs under `backend/monitoring/`,
  explained in `docs/explain-monitoring.md`. Staging disables API docs and exposes
  Traefik metrics on a private-only entrypoint.
  Note: the OTLP exporter and `tempo:4317` are wired unconditionally at import in
  `main.py`, so local runs without a Tempo collector log export failures (benign).

## 10. Test strategy

- Backend tests use pytest and pytest-asyncio with `PYTHONPATH=src`; `tests/conftest.py`
  configures isolated test settings before importing `ai_companion`. No network calls —
  PostgreSQL/LLM are mocked.
- Backend tests are organized into `backend/tests/unit/` and `backend/tests/integration/`.
  CI runs the two directories as separate pytest jobs; the API integration tests use
  FastAPI `TestClient` with `verify_token` patched.
- Frontend unit/component tests use Jest with jsdom and React Testing Library;
  Playwright E2E tests cover auth gating, dashboard data, and chat session/message
  flow. E2E uses a signed test-only Auth.js session and a local mock backend, with
  no Keycloak credentials or production auth bypass. Jest enforces 90% statements,
  branches, functions, and lines across core frontend contexts, API service, shared
  utilities, timer hook, and notification/loading UI; presentation pages and
  browser-only integration clients are excluded. `bun test` runs both suites;
  preview and production workflows fail when either suite fails. `bunx tsc --noEmit`
  remains the frontend typecheck.
