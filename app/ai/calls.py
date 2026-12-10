"""The three AI calls: settings, schemas, requests, the call key, the schema check, prices.

One request shape for the mock and the provider (AI contract sections 2 and 4). Prompts live in evals/prompts/.
"""
from __future__ import annotations

import hashlib
import html
import json
import os
from pathlib import Path

MODEL = "claude-haiku-5-5"  # one constant, never an env setting (docs/ai-model-budget.md rule 2)
BENCH_MODELS = ("claude-sonnet-5-5", "claude-opus-5-5")  # flagged golden-set or benchmark runs only
EFFORT = "low"

PROMPT = {"read": "read-cv.v2", "draft": "draft-criteria.v3", "judge": "judge.v2"}
MAX_TOKENS = {"read": 4000, "draft": 2000, "judge": 1500}
# Per call, including the schema, tag list and JSON envelope. Measured locally before any network call.
MAX_REQUEST_BYTES = 64 * 1024
MAX_CV_LINES = 2048
PURPOSE = {"read": "read_cv", "draft": "draft_criteria", "judge": "judge"}
MASKING_VERSION_UNKNOWN = "unknown"

# USD per million tokens, prompts up to 100K tokens (docs/ai-model-budget.md, AI contract; checked 4 Dec).
# Cache write is the 5-minute write (1.25 x input), cache read 0.1 x input.
PRICE = {
    "claude-haiku-5-5": {"in": 0.10, "out": 0.50, "cw": 0.125, "cr": 0.01},
    "claude-sonnet-5-5": {"in": 2.00, "out": 10.00, "cw": 2.50, "cr": 0.20},
    "claude-opus-5-5": {"in": 4.00, "out": 20.00, "cw": 5.00, "cr": 0.40},
    "mock": {"in": 0.0, "out": 0.0, "cw": 0.0, "cr": 0.0},
}


def prompts_dir() -> Path:
    env = os.environ.get("AI_PROMPTS_DIR")
    if env:
        return Path(env)
    for p in (Path(os.environ.get("APP_ROOT", "/srv")) / "evals" / "prompts",
              Path(__file__).resolve().parents[2] / "evals" / "prompts"):
        if p.is_dir():
            return p
    raise FileNotFoundError("evals/prompts not found: set AI_PROMPTS_DIR")


def prompt_text(kind: str, version: str | None = None) -> str:
    return (prompts_dir() / f"{version or PROMPT[kind]}.md").read_text(encoding="utf-8")


# ---------------------------------------------------------------- schemas (structured output)
S = {"type": "string"}
SA = {"type": "array", "items": S}


def obj(props: dict) -> dict:
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


READ_SCHEMA = obj({
    "roles": {"type": "array", "items": obj({
        "title": S, "employer_kind": S, "start": S, "end": S, "tags": SA, "lines": SA})},
    "facts": {"type": "array", "items": obj({
        "kind": {"type": "string", "enum": ["skill", "certificate", "language", "field"]},
        "tag": S, "level": S, "lines": SA})},
    "instruction_lines": SA,
    "short_line": S,
})
READ_SCHEMA_V1 = obj({k: v for k, v in READ_SCHEMA["properties"].items() if k != "short_line"})

DRAFT_SCHEMA = obj({"criteria": {"type": "array", "items": obj({
    "text": S, "must": {"type": "boolean"},
    "kind": {"type": "string", "enum": ["skill", "years", "certificate", "language", "field"]},
    "tag": S, "level": S, "any_of": SA})}})

JUDGE_SCHEMA = obj({"results": {"type": "array", "items": obj({
    "id": S, "result": {"type": "string", "enum": ["met", "partly", "not_found"]}, "lines": SA})}})

SCHEMA = {"read": READ_SCHEMA, "draft": DRAFT_SCHEMA, "judge": JUDGE_SCHEMA}


def schema_for(kind: str, prompt_version: str) -> dict:
    if kind == "read" and prompt_version.endswith(".v1"):
        return READ_SCHEMA_V1
    return SCHEMA[kind]


def kind_of_schema(schema: dict) -> str | None:
    props = set((schema or {}).get("properties", {}))
    if "roles" in props:
        return "read"
    if "criteria" in props:
        return "draft"
    if "results" in props:
        return "judge"
    return None


def check(value, schema: dict, path: str = "$") -> list[str]:
    """The schema check every reply passes, mock or real. Returns the faults (empty: valid)."""
    t = schema.get("type")
    errs: list[str] = []
    if t == "object":
        if not isinstance(value, dict):
            return [f"{path}: not an object"]
        props = schema.get("properties", {})
        for k in schema.get("required", []):
            if k not in value:
                errs.append(f"{path}.{k}: missing")
        if schema.get("additionalProperties") is False:
            errs += [f"{path}.{k}: not allowed" for k in value if k not in props]
        for k, sub in props.items():
            if k in value:
                errs += check(value[k], sub, f"{path}.{k}")
    elif t == "array":
        if not isinstance(value, list):
            return [f"{path}: not a list"]
        for i, v in enumerate(value):
            errs += check(v, schema.get("items", {}), f"{path}[{i}]")
    elif t == "string":
        if not isinstance(value, str):
            return [f"{path}: not text"]
        if "enum" in schema and value not in schema["enum"]:
            errs.append(f"{path}: {value!r} not one of {schema['enum']}")
    elif t == "boolean":
        if not isinstance(value, bool):
            errs.append(f"{path}: not true or false")
    return errs


# ---------------------------------------------------------------- requests
def cv_rows(lines: list[tuple[str, str]]) -> str:
    """Keep stored text inside its numbered line and the prompt's data delimiters."""
    return "\n".join(f"{i} {html.escape(' '.join(t.splitlines()), quote=False)}" for i, t in lines)


def cv_block(lines: list[tuple[str, str]]) -> str:
    return "<cv>\n" + cv_rows(lines) + "\n</cv>"


def request(kind: str, system_text: str, user_text: str, *, model: str = MODEL, cache: bool = True,
            prompt_version: str | None = None) -> dict:
    sys_block: dict = {"type": "text", "text": system_text}
    if cache:
        sys_block["cache_control"] = {"type": "ephemeral"}
    return {
        "model": model, "max_tokens": MAX_TOKENS[kind],
        "output_config": {"effort": EFFORT, "format": {"type": "json_schema",
                                                        "schema": schema_for(kind, prompt_version or PROMPT[kind])}},
        "system": [sys_block],
        "messages": [{"role": "user", "content": user_text}],
    }


def read_request(lines: list[tuple[str, str]], tag_block: str, **kw) -> dict:
    v = kw.pop("prompt_version", None) or PROMPT["read"]
    return request("read", prompt_text("read", v) + "\n" + tag_block, cv_block(lines), prompt_version=v, **kw)


def draft_request(job_text: str, tag_block: str, **kw) -> dict:
    v = kw.pop("prompt_version", None) or PROMPT["draft"]
    return request("draft", prompt_text("draft", v) + "\n" + tag_block, f"<job>\n{html.escape(job_text, quote=False)}\n</job>",
                   prompt_version=v, **kw)


def judge_request(criteria: list[dict], lines: list[tuple[str, str]], **kw) -> dict:
    """criteria: [{"id", "kind", "tag", "text", "names"}]; names are the tag's spellings (6 at most).
    The judge prompt is under the 512-token cache minimum: no cache."""
    v = kw.pop("prompt_version", None) or PROMPT["judge"]
    crit = json.dumps([{"id": c["id"], "kind": c["kind"], "tag": c["tag"], "text": c["text"],
                        "names": list(c.get("names") or [])[:6]} for c in criteria],
                      ensure_ascii=False, separators=(",", ":"))
    # Preserve JSON semantics for criteria containing angle brackets, including in the mock parser.
    crit = crit.replace("<", "\\u003c").replace(">", "\\u003e")
    user = f"Criteria:\n{crit}\n<cv_lines>\n" + cv_rows(lines) + "\n</cv_lines>"
    return request("judge", prompt_text("judge", v), user, cache=False, prompt_version=v, **kw)


def call_key(kind: str, prompt_version: str, model: str, req: dict) -> str:
    """sha256 of call kind, prompt version, the model that answers (\"mock\" in mock mode) and the request.
    A stored reply under this key is reused, so a retry never pays twice."""
    body = json.dumps([kind, prompt_version, model, req["system"][0]["text"], req["messages"]],
                      ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def request_text(req: dict) -> str:
    """What was sent about the person: the user turn only (the system part is the fixed prompt and tag list)."""
    return "\n".join(m["content"] for m in req["messages"] if isinstance(m.get("content"), str))


def request_bytes(req: dict) -> int:
    """Size of the complete compact JSON request, including the schema and framing."""
    return len(json.dumps(req, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))


def fits_request(req: dict) -> bool:
    """Short-circuit an oversized field before copying it. Include UTF-8 and escaping in the final check."""
    if any(len(m["content"]) > MAX_REQUEST_BYTES for m in req.get("messages", [])):
        return False
    system = req.get("system", [])
    blocks = [system] if isinstance(system, str) else (b["text"] for b in system)
    return all(len(t) <= MAX_REQUEST_BYTES for t in blocks) and request_bytes(req) <= MAX_REQUEST_BYTES


# ---------------------------------------------------------------- money
def cost(model: str, usage: dict, batch: bool = False) -> float:
    p = PRICE.get(model, PRICE[MODEL] if model != "mock" else PRICE["mock"])
    usd = (usage.get("input_tokens", 0) * p["in"] + usage.get("output_tokens", 0) * p["out"]
           + usage.get("cache_creation_input_tokens", 0) * p["cw"]
           + usage.get("cache_read_input_tokens", 0) * p["cr"]) / 1e6
    return round(usd / 2 if batch else usd, 7)


def estimate_tokens(text: str) -> int:
    """Rough count before a call: 0.62 tokens a character for English, 0.81 for Vietnamese (spike, contract 6)."""
    vi = sum(1 for c in text if ord(c) > 0x2FF)
    return int(len(text) * (0.81 if vi > len(text) * 0.04 else 0.62)) + 1


def worst_case(model: str, req: dict) -> float:
    """The most a call can cost: every input token at the cache-write price plus max_tokens of output."""
    p = PRICE.get(model, PRICE[MODEL])
    tin = request_bytes(req)  # conservative byte allowance includes schema and framing
    return round((tin * max(p["in"], p["cw"]) + req["max_tokens"] * p["out"]) / 1e6, 7)
