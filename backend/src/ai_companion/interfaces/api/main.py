import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.trace.sampling import TraceIdRatioBased
from prometheus_fastapi_instrumentator import Instrumentator
from starlette.middleware.base import BaseHTTPMiddleware

from ai_companion.core.auth import verify_token
from ai_companion.database.session import dispose_engine
from ai_companion.interfaces.api.dashboard import dashboard_router
from ai_companion.interfaces.api.routes import chat_router
from ai_companion.settings import settings

logger = logging.getLogger(__name__)
docs_enabled = settings.ENVIRONMENT.lower() == "development"


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await dispose_engine()


app = FastAPI(
    lifespan=lifespan,
    title="AI Companion API",
    description="API for AI Companion application",
    version="1.0.0",
    openapi_url="/openapi.json" if docs_enabled else None,
    docs_url="/docs" if docs_enabled else None,
    redoc_url="/redoc" if docs_enabled else None,
)

# --- OpenTelemetry traces ---
# 10% sampling rate
sampler = TraceIdRatioBased(0.1)
provider = TracerProvider(sampler=sampler)
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint="http://tempo:4317", insecure=True)))
trace.set_tracer_provider(provider)
FastAPIInstrumentor.instrument_app(app)

# --- Prometheus metrics ---
Instrumentator().instrument(app).expose(app, endpoint="/metrics", include_in_schema=False)
class AuthMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Skip auth for specific endpoints
        if request.method == "OPTIONS":
            return await call_next(request)

        public_paths = {"/api/health", "/metrics", "/favicon.ico"}
        if docs_enabled:
            public_paths.update({"/docs", "/redoc", "/openapi.json"})
        if request.url.path in public_paths or request.url.path.startswith("/static/"):
            return await call_next(request)

        try:
            auth_header = request.headers.get("Authorization")
            token = auth_header.split(" ", 1)[1].strip() if auth_header and auth_header.lower().startswith("bearer ") else None

            if not token:
                # No token provided
                return JSONResponse(
                    status_code=401,
                    content={"detail": "Authentication required. No valid Bearer token found."}
                )

            user_id = verify_token(token)
        except Exception:
            logger.exception("Authentication verification failed")
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid authentication token"}
            )
            
        if not user_id:
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid authentication token"}
            )

        request.state.user_id = user_id
        return await call_next(request)

# Startup event to verify configuration
@app.on_event("startup")
async def startup_event():
    logger.info("API starting in %s environment", settings.ENVIRONMENT)

app.add_middleware(AuthMiddleware)

app.include_router(chat_router)
app.include_router(dashboard_router)
