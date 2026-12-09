"""A part with nothing built yet: answers /health and /metrics on its port and waits."""

import logging
import os

import uvicorn
from fastapi import FastAPI
from prometheus_client import make_asgi_app


def run(args: list[str]) -> int:
    part = os.environ.get("APP_PART", "app")
    port = int(os.environ.get("PORT", "8002"))
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/health")
    def health():
        return {"ok": True, "part": part, "built": False}

    app.mount("/metrics", make_asgi_app())
    logging.getLogger(__name__).info("%s: not built yet; waiting on port %s", part, port)
    uvicorn.run(app, host="0.0.0.0", port=port, log_level="warning")
    return 0
