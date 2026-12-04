"""The outside systems the product talks to, mocked (.agents/docs/architecture/mocks.md). State in memory; reset clears it.

Sign-in and HR positions read fixtures/seed/users.json and positions.json baked into the image.
A user's `code` is the `id` in users.json; db/seed must use the same codes.
The AI mock is the AI owner's: if app/ai/mock.py has a `router`, it is mounted here.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
import uuid
from collections import OrderedDict
from datetime import datetime, timezone

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from prometheus_client import Counter, make_asgi_app

from app.core import config
from app.mocks.sources import router as sources_router

log = logging.getLogger("mocks")
SEED = config.ROOT / "fixtures" / "seed"
MOCKS = ("signin", "hr", "messages", "ai")
MODES = ("none", "down", "slow")
START = {
    "signin": os.environ.get("MOCK_SIGNIN_FAIL", "none"),
    "hr": os.environ.get("MOCK_HR_FAIL", "none"),
    "messages": os.environ.get("MOCK_MESSAGES_FAIL", "none"),
    "ai": os.environ.get("AI_MOCK_FAIL", "none"),
}
SLOW_SECONDS = {"signin": 5, "hr": 5, "messages": 5, "ai": 30}

CALLS = Counter("mock_calls_total", "Calls to a mock", ["part", "stage", "outcome"])

state: dict = {"switch": dict(START), "messages": OrderedDict()}


def load(name: str, key: str) -> list:
    try:
        return json.loads((SEED / name).read_text(encoding="utf-8")).get(key, [])
    except (OSError, ValueError):
        log.warning("fixtures/seed/%s not in the image: the mock answers an empty list", name)
        return []


def load_users() -> list:
    """Every user list in the seed fixtures: users.json first, then any other file with a `users` list (a client
    added with rows only brings its own file). The same id twice counts once."""
    out, seen = [], set()
    names = ["users.json"] + sorted(p.name for p in SEED.glob("*.json") if p.name != "users.json") if SEED.is_dir() else []
    for name in names:
        try:
            doc = json.loads((SEED / name).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        rows = doc.get("users") if isinstance(doc, dict) else None
        for u in rows if isinstance(rows, list) else []:
            if isinstance(u, dict) and u.get("id") and u["id"] not in seen:
                seen.add(u["id"])
                out.append(u)
    if not out:
        log.warning("no users in fixtures/seed: the sign-in mock answers an empty list")
    return out


USERS = load_users()
POSITIONS = load("positions.json", "positions")


def public_user(u: dict) -> dict:
    return {"code": u.get("id"), "name": u.get("name"), "client": u.get("client"), "role": u.get("type"),
            "title": u.get("title")}


async def gate(mock: str) -> None:
    mode = state["switch"][mock]
    if mode == "down":
        CALLS.labels("mocks", mock, "down").inc()
        raise HTTPException(503, f"{mock} mock is switched to fail")
    if mode == "slow":
        await asyncio.sleep(SLOW_SECONDS[mock])
    CALLS.labels("mocks", mock, "ok").inc()


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.exception_handler(HTTPException)
async def plain(_: Request, e: HTTPException):
    return JSONResponse({"error": {"code": "mock_" + str(e.status_code), "message": str(e.detail)}}, e.status_code)


@app.get("/health")
def health():
    return {"ok": True, "users": len(USERS), "positions": len(POSITIONS)}


@app.get("/mock/idp/users")
async def idp_users():
    await gate("signin")
    return {"items": [public_user(u) for u in USERS], "total": len(USERS)}


@app.post("/mock/idp/assert")
async def idp_assert(body: dict):
    await gate("signin")
    code = body.get("user_code")
    for u in USERS:
        if u.get("id") == code:
            return public_user(u)
    raise HTTPException(404, "No such user.")


@app.get("/mock/hr/positions")
async def hr_positions():
    await gate("hr")
    return {"items": POSITIONS, "total": len(POSITIONS)}


@app.get("/mock/hr/positions/{pid}")
async def hr_position(pid: str):
    await gate("hr")
    for p in POSITIONS:
        if p.get("position_id") == pid:
            return p
    raise HTTPException(404, "No such position.")


BOX_RE = re.compile(r"^[0-9a-f]{32}$")
BOX_MAX, BOXES_MAX = 200, 500


@app.post("/mock/messages")
async def message_send(body: dict):
    """One box per browser session (conflict 2): the api passes the caller's `box` cookie value."""
    await gate("messages")
    box = str(body.get("box", ""))
    if not BOX_RE.match(box):
        raise HTTPException(422, "A message needs the sender's `box`: 32 hex characters.")
    if body.get("kind") not in ("link", "password", "notice") or not body.get("to"):
        raise HTTPException(422, "A message needs `to` and a `kind` of link, password or notice.")
    msg = {"id": str(uuid.uuid4()), "at": datetime.now(timezone.utc).isoformat(), "to": str(body["to"])[:200],
           "kind": body["kind"], "body": str(body.get("body", ""))[:2000]}
    boxes: OrderedDict = state["messages"]
    items = boxes.pop(box, [])
    items.insert(0, msg)
    del items[BOX_MAX:]
    boxes[box] = items  # newest box last; the oldest box goes first when there are too many
    while len(boxes) > BOXES_MAX:
        boxes.popitem(last=False)
    return {"id": msg["id"]}


@app.get("/mock/messages")
async def message_box(request: Request):
    """Public through the proxy (GET only): the box named by the `box` cookie, and nothing else."""
    box = request.cookies.get("box", "")
    items = state["messages"].get(box, []) if BOX_RE.match(box) else []
    return {"items": items, "total": len(items)}


@app.get("/mock/switch")
def switches():
    return state["switch"]


@app.post("/mock/switch")
def switch(body: dict):
    mock, mode = body.get("mock"), body.get("mode")
    allowed = MODES + (("budget", "malformed") if mock == "ai" else ())
    if mock not in MOCKS or mode not in allowed:
        raise HTTPException(422, f"mock is one of {MOCKS}; mode is one of {allowed}")
    state["switch"][mock] = mode
    return state["switch"]


@app.post("/mock/reset")
def reset():
    state["switch"] = dict(START)
    state["messages"] = OrderedDict()
    return {"ok": True, "at": time.time()}


try:  # the AI owner's mock, when it exists
    from app.ai.mock import router as ai_router  # type: ignore

    app.include_router(ai_router)
except ImportError:
    pass

app.include_router(sources_router)
app.mount("/metrics", make_asgi_app())


def run(args: list[str]) -> int:
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8001")), log_level="warning")
    return 0
