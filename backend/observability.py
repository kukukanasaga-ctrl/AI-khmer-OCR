"""Cross-cutting HTTP plumbing: logging, request tracing and rate limiting.

Kept out of ``app.py`` so the application module reads as what it is — settings,
lifespan and routers. Everything here runs for every request.
"""
from __future__ import annotations

import asyncio
import contextvars
import ipaddress
import logging
import time
import uuid
from typing import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address

from config import settings
from services.telemetry_service import telemetry_service

logger = logging.getLogger("cambo")

request_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

# Probes and docs pages are noise in the activity log.
_UNTRACED_PREFIXES = ("/health", "/docs", "/redoc", "/openapi.json")


def configure_logging(debug: bool) -> None:
    """Tag every log record with the current request id and configure the root logger."""
    previous_factory = logging.getLogRecordFactory()

    def record_factory(*args, **kwargs):
        record = previous_factory(*args, **kwargs)
        record.request_id = request_id_ctx.get("-")
        return record

    logging.setLogRecordFactory(record_factory)
    logging.basicConfig(
        level=logging.DEBUG if debug else logging.INFO,
        format="%(asctime)s %(levelname)s [%(request_id)s] %(name)s: %(message)s",
    )


def client_ip(request: Request) -> str:
    """Rate-limit key: the real client IP.

    Behind the frontend/admin nginx proxy every request arrives from a private
    Docker address, which would make all users share one rate-limit bucket. Only
    in that case trust the proxy headers: Cloudflare in front of Render
    overwrites CF-Connecting-IP, and nginx in Docker Compose sets X-Real-IP. A
    direct public client can't spoof its key this way.
    """
    peer = get_remote_address(request)
    try:
        if ipaddress.ip_address(peer).is_private:
            forwarded = (
                request.headers.get("cf-connecting-ip", "").strip()
                or request.headers.get("x-real-ip", "").strip()
            )
            if forwarded:
                return forwarded
    except ValueError:
        pass
    return peer


# Per-IP rate limiting for chat/upload endpoints.
limiter = Limiter(key_func=client_ip, default_limits=[f"{settings.rate_limit_per_minute}/minute"])

# Fire-and-forget tasks (one activity row per request) are kept in a strong
# reference set: asyncio only holds weak ones, so an unreferenced task can be
# garbage-collected mid-flight.
_background_tasks: set[asyncio.Task] = set()


def _spawn(coro) -> None:
    task = asyncio.create_task(coro)
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)


async def _rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Slow down a bit."})


def _record_request(request: Request, status_code: int, elapsed_ms: float) -> None:
    """Add one request to the in-memory feed and to the durable activity table."""
    path = request.url.path
    if path.startswith(_UNTRACED_PREFIXES):
        return
    action = f"{request.method} {path}"
    telemetry_service.record_activity(action=action, status_code=status_code, latency_ms=elapsed_ms)
    _spawn(
        telemetry_service.record_activity_db(
            action=action, status_code=status_code, latency_ms=elapsed_ms
        )
    )


async def request_context(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Give each request an id, log its outcome and feed the telemetry service."""
    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:16]
    request.state.request_id = request_id
    token = request_id_ctx.set(request_id)
    started = time.perf_counter()
    response = None
    try:
        response = await call_next(request)
    finally:
        request_id_ctx.reset(token)
        elapsed_ms = (time.perf_counter() - started) * 1000
        if response is None:
            logger.warning("%s %s failed after %.1fms", request.method, request.url.path, elapsed_ms)
        else:
            response.headers["X-Request-ID"] = request_id
            response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.1f}"
            logger.info(
                "%s %s -> %d (%.1fms)",
                request.method, request.url.path, response.status_code, elapsed_ms,
            )
            _record_request(request, response.status_code, elapsed_ms)
    return response


def install_observability(app: FastAPI) -> None:
    """Rate limiting, CORS and request tracing.

    Starlette applies middleware outside-in — the last one added is the
    outermost — so tracing is registered after CORS to wrap every response.
    """
    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)
    app.add_exception_handler(RateLimitExceeded, _rate_limit_handler)

    origins = settings.origins_list
    origin_regex = settings.cors_origin_regex or None
    if origins == ["*"]:
        origins, origin_regex = [], ".*"
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_origin_regex=origin_regex,
        # Auth uses bearer tokens in the Authorization header, never cookies, so
        # browsers don't need to send credentials cross-origin.
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.middleware("http")(request_context)
