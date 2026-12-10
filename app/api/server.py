"""api: FastAPI, 2 processes (system-map.md section 2). Sessions, every screen's data, upload intake.
Never opens a file, never calls the AI. Start: python -m app api.
"""
from __future__ import annotations

import logging
import os
import time

import psycopg
import uvicorn
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import admin, ai, export, guest, imports, jobs, library, modules_api, runs, screening, session, share, skeleton, telemetry
from app.api import settings as settings_api
from app.api.errors import ApiError, error
from app.core.errors import NOT_FOUND_TEXT
from app.core import config, db
from app.core.metrics import REQUESTS, LATENCY, metrics_app, request_span

log = logging.getLogger("api")


def _tune_memory() -> None:
    """Keep each worker's memory down (row 33, 38: the api grew to whatever limit it was given). glibc gives every
    thread its own memory arena and keeps freed memory; with a thread for each request in flight the arenas grow side
    by side and never shrink. Two arenas, memory given back at 128 KiB, big buffers from the system on their own."""
    try:
        import ctypes

        libc = ctypes.CDLL("libc.so.6")
        libc.mallopt(-8, int(os.environ.get("API_MALLOC_ARENAS", "2")))   # M_ARENA_MAX
        libc.mallopt(-1, 128 * 1024)                                       # M_TRIM_THRESHOLD
        libc.mallopt(-3, 128 * 1024)                                       # M_MMAP_THRESHOLD
    except (OSError, AttributeError):
        log.debug("not glibc: the allocator is left as it is")


_tune_memory()
CHANGES = {"POST", "PUT", "PATCH", "DELETE"}

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.on_event("startup")
async def _limit_threads() -> None:
    """The sync routes run in a thread pool of 40 by default; the database pool holds 4 connections, so more than a few
    threads only wait. A small pool keeps the threads (and their memory) few."""
    import anyio.to_thread

    anyio.to_thread.current_default_thread_limiter().total_tokens = int(os.environ.get("API_THREADS", "8"))


@app.middleware("http")
async def rules(request: Request, call_next):
    t = time.perf_counter()
    started_ns = time.time_ns()
    path = request.url.path
    status = 500
    try:
        if path.startswith("/api/") and request.method in CHANGES and request.headers.get("x-requested-with") != "app":
            resp = error(403, "bad_request", "This request is missing the app header. Reload the page and try again.")
        else:
            resp = await call_next(request)
        status = resp.status_code
        resp.headers["Cache-Control"] = "no-store"
        return resp
    finally:
        route = request.scope.get("route")
        stage = getattr(route, "path", "other") if route else "other"
        REQUESTS.labels("api", stage, f"{status // 100}xx").inc()
        LATENCY.labels("api", stage).observe(time.perf_counter() - t)
        if path.startswith("/api/"):
            request_span(request.method, stage, status, started_ns)


@app.exception_handler(ApiError)
async def api_error(_: Request, e: ApiError):
    return error(e.status, e.code, e.message, getattr(e, "field", None), getattr(e, "extra", None), getattr(e, "headers", None))


@app.exception_handler(RequestValidationError)
async def bad_request(_: Request, e: RequestValidationError):
    first = e.errors()[0] if e.errors() else {}
    field = ".".join(str(x) for x in first.get("loc", [])[1:])
    return error(422, "bad_request", f"Check {field or 'the request'}: {first.get('msg', 'wrong shape')}.",
                 field or None)


@app.exception_handler(StarletteHTTPException)
async def http_error(_: Request, e: StarletteHTTPException):
    if e.status_code == 404:
        return error(404, "not_found", NOT_FOUND_TEXT)
    if e.status_code == 405:
        return error(405, "bad_request", "This action is not allowed here.")
    return error(e.status_code, "bad_request", "The request could not be handled.")


# A database function refused: not there or not the caller's (P0002), or the role may not (42501). These are answers,
# not crashes: they have their own handlers, so nothing is logged as a traceback (a handler for `Exception` is run by
# the server-error layer, which logs the exception again after answering).
@app.exception_handler(psycopg.errors.NoDataFound)
async def db_not_found(_: Request, e: Exception):
    return error(404, "not_found", NOT_FOUND_TEXT)


@app.exception_handler(psycopg.errors.InsufficientPrivilege)
async def db_not_allowed(_: Request, e: Exception):
    return error(403, "role_not_allowed", "This action is not open to your role. Ask an admin if you need it.")


@app.exception_handler(Exception)
async def crash(_: Request, e: Exception):
    log.exception("unhandled error")
    return error(500, "server_error", "Something went wrong on our side. Try again in a minute.")


@app.get("/api/health")
def health():
    """{ok, commit} (api.md). ok means the database answers. 503 when it does not."""
    state = db.ping()
    ok = state["db"] == "up"
    body = {"ok": ok, "commit": config.commit(), "db": state["db"], "schema": state["schema"]}
    return body if ok else JSONResponse(body, status_code=503)


app.include_router(session.router)
app.include_router(runs.router)
app.include_router(ai.router)
app.include_router(admin.router)
app.include_router(library.router)
app.include_router(imports.router)
app.include_router(settings_api.router)
app.include_router(jobs.router)
app.include_router(modules_api.router)
app.include_router(screening.router)
app.include_router(export.router)
app.include_router(share.router)
app.include_router(guest.router)
app.include_router(telemetry.router)
# Built routes are included above this line. Everything else in api.md answers 501 not_built.
app.include_router(skeleton.router(set()))
app.mount("/metrics", metrics_app())


def run(args: list[str]) -> int:
    prom = os.environ.get("PROMETHEUS_MULTIPROC_DIR")
    if prom:  # counters of an earlier start would be summed in: clear them
        for name in os.listdir(prom):
            os.remove(os.path.join(prom, name))
    uvicorn.run("app.api.server:app", host="0.0.0.0", port=int(os.environ.get("PORT", "8000")),
                workers=int(os.environ.get("API_WORKERS", "2")), log_level="warning",
                limit_max_requests=int(os.environ.get("API_MAX_REQUESTS", "20000")) or None,   # a worker that served this many starts again clean
                proxy_headers=True, forwarded_allow_ips="*")
    return 0
