import os

# Middleware must convert unexpected failures into an HTTP response.
# ruff: noqa: BLE001
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer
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


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await dispose_engine()


app = FastAPI(
    lifespan=lifespan,
    title="AI Companion API",
    description="API for AI Companion application",
    version="1.0.0",
    openapi_url="/openapi.json",
    docs_url="/docs"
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
security = HTTPBearer()


class AuthMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Skip auth for specific endpoints
        if request.method == "OPTIONS":
            return await call_next(request)

        public_prefixes = (
            "/api/health", 
            "/docs", 
            "/redoc", 
            "/openapi.json", 
            "/static", 
            "/favicon.ico",
            "/metrics"
        )
        if any(request.url.path.startswith(p) for p in public_prefixes):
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
            
            if not user_id:
                return JSONResponse(
                    status_code=401,
                    content={"detail": "Invalid authentication token"}
                )

            # Add user_id to request state
            request.state.user_id = user_id
            return await call_next(request)
        except Exception as e:
            print(f"Auth middleware error: {e!s}")
            return JSONResponse(
                status_code=401,
                content={"detail": str(e)}
            )

# Startup event to verify configuration
@app.on_event("startup")
async def startup_event():
    print("=== API STARTUP DEBUG ===")
    print(f"ENVIRONMENT: {os.getenv('ENVIRONMENT', 'NOT SET')}")
    print("=========================")

app.add_middleware(AuthMiddleware)

app.include_router(chat_router)
app.include_router(dashboard_router)
