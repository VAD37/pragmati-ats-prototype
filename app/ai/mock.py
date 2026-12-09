"""The AI mock: POST /mock/ai/v1/messages, the provider's request and reply shape (.agents/docs/architecture/mocks.md).

Mounted by the `mocks` part (app/mocks/server.py includes `router`). Answers, in this order:
1. A recorded reply under evals/replies/<kind>/<key>.json, key = sha256 of (call kind, system text, user turn).
   Real replies saved by the evaluation runner replay here at $0 (DONE@d995f05 default 57).
2. The keyword rules of app/ai/rules.py over the masked text, the criteria and the tag list in the request.

Fail switch (AI_MOCK_FAIL or POST /mock/switch {"mock": "ai", "mode": ...}): none, down (503), slow (30 s, then
the answer), budget (402, refused before any work), malformed (a reply that fails the schema check).
Usage comes back with model "mock"; the ai part prices it at $0.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import os
import re
import time
import uuid
from collections import deque
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse

from app.ai import calls, rules
from app.ai.tags import TagList

router = APIRouter()
SLOW_SECONDS = float(os.environ.get("AI_MOCK_SLOW_SECONDS", "30"))
SEEN: deque = deque(maxlen=200)  # the user turns received, for the leak scans of AI checks 9 and 13 (local only)
LINE = re.compile(r"^(p\d+\.\d+)\s(.*)$")


def replies_dir() -> Path:
    return calls.prompts_dir().parent / "replies"


def fixture_key(kind: str, system_text: str, user_text: str) -> str:
    body = json.dumps([kind, system_text, user_text], ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def recorded(kind: str, key: str) -> dict | None:
    p = replies_dir() / kind / f"{key}.json"
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def tag_list(system_text: str) -> TagList:
    """The tag list the request carries: one tag per line, `id | kind | names | implies`, after "Tag list."."""
    tags, on = [], False
    for line in system_text.splitlines():
        if line.startswith("Tag list."):
            on = True
            continue
        if not on or line.count(" | ") < 3:
            continue
        tid, kind, names, implies = (x.strip() for x in line.split(" | ", 3))
        tags.append({"id": tid, "kind": kind, "names": [n.strip() for n in names.split(",") if n.strip()],
                     "implies": [n.strip() for n in implies.split(",") if n.strip()]})
    return TagList(tags)


def numbered(text: str) -> list[tuple[str, str]]:
    out = []
    for line in text.splitlines():
        m = LINE.match(line.strip())
        if m:
            out.append((m.group(1), m.group(2)))
    return out


def answer(body: dict) -> tuple[str, dict]:
    """The call kind and the reply JSON for one request. Raises ValueError on a request it cannot read."""
    schema = ((body.get("output_config") or {}).get("format") or {}).get("schema") or {}
    kind = calls.kind_of_schema(schema)
    if not kind:
        raise ValueError("no output schema: the mock answers the read, draft and judge calls only")
    system_text = "".join(b.get("text", "") for b in body.get("system") or [] if isinstance(b, dict))
    user = "\n".join(m["content"] for m in body.get("messages") or [] if isinstance(m.get("content"), str))
    SEEN.append({"at": time.time(), "kind": kind, "text": user})
    rec = recorded(kind, fixture_key(kind, system_text, user))
    if rec is not None:
        return kind, rec["reply"]
    if kind == "read":
        reply = rules.read(numbered(user), tag_list(system_text))
        if "short_line" not in schema.get("properties", {}):
            reply.pop("short_line", None)
        return kind, reply
    if kind == "draft":
        job = user.split("<job>", 1)[-1].rsplit("</job>", 1)[0]
        return kind, rules.draft(job, tag_list(system_text))
    crit_txt = user.split("Criteria:", 1)[-1].split("<cv_lines>", 1)[0].strip()
    criteria = json.loads(crit_txt or "[]")
    lines = numbered(user.split("<cv_lines>", 1)[-1])
    # A judge request carries each criterion's spellings (`names`), not the whole tag list.
    tl = TagList([{"id": c.get("tag", ""), "kind": c.get("kind", "skill"),
                   "names": c.get("names") or [c.get("tag", "").removeprefix("new:").replace("-", " ")],
                   "implies": []} for c in criteria])
    return kind, rules.judge(criteria, lines, tl)


def usage_of(body: dict, reply: dict) -> dict:
    sys_t = "".join(b.get("text", "") for b in body.get("system") or [] if isinstance(b, dict))
    user = "\n".join(m["content"] for m in body.get("messages") or [] if isinstance(m.get("content"), str))
    return {"input_tokens": calls.estimate_tokens(sys_t + user),
            "output_tokens": calls.estimate_tokens(json.dumps(reply, ensure_ascii=False)),
            "cache_creation_input_tokens": 0, "cache_read_input_tokens": 0}


def switch_mode() -> str:
    try:
        from app.mocks import server  # the mocks part holds the switch

        return server.state["switch"].get("ai", "none")
    except Exception:  # noqa: BLE001 - imported outside the mocks part (tests, evaluation)
        return os.environ.get("AI_MOCK_FAIL", "none")


def message(body: dict, mode: str = "none") -> tuple[int, dict]:
    """The whole mock as a plain function: (HTTP status, reply). Used by the route and by in-process tests."""
    if mode == "down":
        return 503, {"type": "error", "error": {"type": "overloaded_error", "message": "AI mock is switched to fail"}}
    if mode == "budget":
        return 402, {"type": "error", "error": {"type": "budget_reached", "message": "AI budget reached"}}
    try:
        kind, reply = answer(body)
    except (ValueError, KeyError, TypeError) as e:
        return 400, {"type": "error", "error": {"type": "invalid_request_error", "message": str(e)[:200]}}
    text = json.dumps(reply, ensure_ascii=False)
    if mode == "malformed":
        text = '{"roles": "not a list", "results": 7'
    return 200, {
        "id": "msg_mock_" + uuid.uuid4().hex[:20], "type": "message", "role": "assistant", "model": "mock",
        "content": [{"type": "text", "text": text}], "stop_reason": "end_turn", "stop_sequence": None,
        "usage": usage_of(body, reply),
    }


@router.post("/mock/ai/v1/messages")
async def messages(request: Request):
    mode = switch_mode()
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "The body is not JSON.")
    if mode == "slow":
        await asyncio.sleep(SLOW_SECONDS)
    status, out = message(body, "none" if mode == "slow" else mode)
    return JSONResponse(out, status)


@router.get("/mock/ai/requests")
def seen(kind: str | None = None):
    """What the mock received (the user turns), newest last. Inside the Docker network only (mocks.md)."""
    items = [s for s in SEEN if not kind or s["kind"] == kind]
    return {"items": items, "total": len(items)}
