"""init: runs once at each start, then exits. Also the reset command.

    python -m app init            build the tables if db/schema.sql changed, load the seed, set passwords, load the ledger
    python -m app init reset      empty public and load the seed again; keep AI spend, stored replies, the golden set
    python -m app init reset --all   also clear stored replies and the golden set (never the spend)

Order (plan.md hand-off 2): db/schema.sql, db/keep.sql, db/seed/*.sql in name order, all in ONE transaction,
so a broken file leaves the old tables as they were and init exits 1 (the deploy then fails and the old api stays).
The SQL files run through psql exactly as written. They must not hold BEGIN or COMMIT of their own.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import httpx
import psycopg
from psycopg import sql

from app.core import config

log = logging.getLogger("init")

SCHEMA = config.DB_DIR / "schema.sql"
KEEP = config.DB_DIR / "keep.sql"
SEED_DIR = config.DB_DIR / "seed"
LEDGER = config.ROOT / "evals" / "ledger.jsonl"


def owner_password() -> str:
    return os.environ.get("POSTGRES_PASSWORD", "")


def connect() -> psycopg.Connection:
    dsn = config.dsn(config.OWNER_USER, owner_password(), "init")
    last = None
    for _ in range(60):  # db may still be starting
        try:
            return psycopg.connect(dsn, autocommit=True)
        except psycopg.OperationalError as e:
            last = e
            if "password authentication failed" in str(e):
                # A database volume keeps the owner password it was first made with. Say what to run; no secret shown.
                raise SystemExit("\n".join([
                    "init: the database refused the owner password. Its volume was made with another"
                    " POSTGRES_PASSWORD than the one set now.",
                    "  To keep the data: start again with the password the volume was made with"
                    " (set POSTGRES_PASSWORD to it in the shell or in .env).",
                    "  To start fresh on this machine (local data is lost):",
                    "    docker compose -p <project> down -v",
                    "    docker compose -p <project> up --build -d",
                    "  (<project> is pragmati-dev for the local stack.)"]))
            time.sleep(1)
    raise SystemExit(f"init: the database did not answer in 60 s ({type(last).__name__})")


def sha(paths: list[Path]) -> str:
    h = hashlib.sha256()
    for p in paths:
        h.update(p.name.encode())
        h.update(p.read_bytes())
    return h.hexdigest()


def seed_files() -> list[Path]:
    return sorted(SEED_DIR.glob("*.sql")) if SEED_DIR.is_dir() else []


def ensure_logins(conn: psycopg.Connection) -> None:
    """The two service logins exist and carry the passwords from the environment. Never printed."""
    pairs = [(login, os.environ.get(name, "")) for login, name in config.PASSWORD_ENV.items()]
    for login, password in pairs:
        exists = conn.execute("select 1 from pg_roles where rolname = %s", (login,)).fetchone()
        if not exists:
            conn.execute(sql.SQL("create role {} login").format(sql.Identifier(login)))
        if password:
            conn.execute(sql.SQL("alter role {} with login password {}").format(sql.Identifier(login), sql.Literal(password)))
        else:
            log.warning("no password set for %s: it cannot sign in", login)


def psql(files: list[Path], pre_sql: str = "") -> None:
    """Run the files in one transaction. Raises with psql's own error text on failure."""
    env = dict(os.environ, PGHOST=config.DB_HOST, PGPORT=str(config.DB_PORT), PGDATABASE=config.DB_NAME,
               PGUSER=config.OWNER_USER, PGPASSWORD=owner_password(), PGAPPNAME="init",
               PGOPTIONS="-c client_min_messages=warning")
    args = ["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction"]
    if pre_sql:
        args += ["-c", pre_sql]
    for f in files:
        args += ["-f", str(f)]
    # -c and -f together run in order inside the one transaction (psql 15).
    r = subprocess.run(args, env=env, capture_output=True, text=True, cwd=str(config.DB_DIR))
    for line in (r.stdout + r.stderr).splitlines():
        if line.strip() and "NOTICE" not in line:
            log.info("psql: %s", line)
    if r.returncode != 0:
        raise RuntimeError(f"psql exit {r.returncode}")


REBUILD = "drop schema if exists public cascade; create schema public; grant usage on schema public to public;"
# What was paid for stays, untied from the people about to be dropped (tables.md, "Kept across a reset").
# keep.sql adds its foreign keys into public again; a dangling person id would make that fail.
# A client's own AI limit is demo state like the rows of public: a rebuild puts every client back on the site's limit.
UNTIE = """do $$ begin
  if to_regclass('keep.client_limits') is not null then delete from keep.client_limits; end if;
  if to_regclass('keep.ai_calls') is not null then
    update keep.ai_calls set person_id = null, cv_id = null, request_text = null; end if;
  if to_regclass('keep.golden_pairs') is not null then update keep.golden_pairs set person_id = null; end if;
end $$;"""
# reset --all: also the stored replies and the golden set. Never the spend (keep.ai_usage, keep.budget).
FORGET = """do $$ begin
  if to_regclass('keep.eval_results') is not null then delete from keep.eval_results; end if;
  if to_regclass('keep.golden_pairs') is not null then delete from keep.golden_pairs; end if;
  if to_regclass('keep.ai_calls') is not null then delete from keep.ai_calls; end if;
end $$;"""


def build(conn: psycopg.Connection, reason: str, forget: bool = False) -> None:
    files = [SCHEMA] + ([KEEP] if KEEP.exists() else []) + seed_files()
    log.info("building the tables (%s): %s", reason, ", ".join(str(f.relative_to(config.ROOT)) for f in files))
    t = time.monotonic()
    # meta is written in the same transaction, by a last small file. seed_version stays the data owner's.
    tail = Path("/tmp/init-meta.sql")
    tail.write_text(
        "create table if not exists public.meta (schema_hash text, keep_hash text, built_at timestamptz, seed_version text);\n"
        f"update public.meta set schema_hash = '{build_hash()}', keep_hash = '{sha([KEEP]) if KEEP.exists() else ''}', built_at = now();\n"
        f"insert into public.meta (schema_hash, built_at) select '{build_hash()}', now() where not exists (select 1 from public.meta);\n"
    )
    psql(files + [tail], pre_sql=(FORGET if forget else "") + UNTIE + REBUILD)
    log.info("tables built in %.1f s", time.monotonic() - t)


def build_hash() -> str:
    """One hash over schema.sql, keep.sql and the seed files: any change rebuilds public and reloads the seed.
    (A seed change alone also wipes the demo data. Building takes about a second.)"""
    return sha([SCHEMA] + ([KEEP] if KEEP.exists() else []) + seed_files())


def built_hash(conn: psycopg.Connection) -> tuple[str | None, str | None]:
    if not conn.execute("select to_regclass('public.meta')").fetchone()[0]:
        return None, None
    row = conn.execute("select schema_hash, seed_version from public.meta limit 1").fetchone()
    return (row[0], row[1]) if row else (None, None)


def load_ledger(conn: psycopg.Connection) -> None:
    """evals/ledger.jsonl counts as money already spent: one keep.ai_usage row per line, origin evals_ledger."""
    if not LEDGER.exists():
        log.info("no evals/ledger.jsonl: nothing spent outside the product yet")
        return
    if not conn.execute("select to_regclass('keep.ai_usage')").fetchone()[0]:
        log.info("keep.ai_usage is not built yet: the ledger waits")
        return
    purposes = {"read": "read_cv", "draft": "draft_criteria", "judge": "judge"}
    rows = 0
    try:
        with conn.transaction():
            for line in LEDGER.read_text(encoding="utf-8").splitlines():
                if not line.strip():
                    continue
                j = json.loads(line)
                p = str(j.get("purpose", "")).lower()
                purpose = next((v for k, v in purposes.items() if k in p), "read_cv")
                key = hashlib.sha256(line.encode()).hexdigest()
                cur = conn.execute(
                    """insert into keep.ai_usage (at, purpose, call_key, model, prompt_version, input_tokens, output_tokens,
                           cache_read_tokens, cache_write_tokens, cost_usd, ms, status, origin, ledger_key)
                       values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'ok', 'evals_ledger', %s)
                       on conflict (ledger_key) do nothing""",
                    (j.get("ts"), purpose, j.get("call") or key, j.get("model"), j.get("prompt_version"),
                     j.get("input_tokens", 0), j.get("output_tokens", 0), j.get("cache_read_tokens", 0),
                     j.get("cache_write_tokens", 0), j.get("cost_usd", 0), j.get("ms", 0), key),
                )
                if cur.rowcount:
                    rows += 1
            # Spent is never below what keep.ai_usage says was paid (ledger included). Safe to run at every start.
            if conn.execute("select to_regclass('keep.budget')").fetchone()[0]:
                conn.execute(
                    """update keep.budget set spent_usd = greatest(spent_usd,
                         (select coalesce(sum(cost_usd), 0) from keep.ai_usage where status in ('ok', 'failed')))""")
        total = conn.execute(
            "select coalesce(sum(cost_usd), 0) from keep.ai_usage where origin = 'evals_ledger'"
        ).fetchone()[0]
        log.info("ledger: %d new rows; spent outside the product: $%s", rows, total)
    except psycopg.Error as e:
        log.warning("ledger not loaded (%s): %s", type(e).__name__, str(e).splitlines()[0])


def clear_spool() -> int:
    n = 0
    if config.SPOOL.is_dir():
        for p in config.SPOOL.iterdir():
            if p.is_dir():
                shutil.rmtree(p, ignore_errors=True)
            else:
                p.unlink(missing_ok=True)
            n += 1
    return n


def reset(conn: psycopg.Connection, everything: bool) -> int:
    if SCHEMA.exists():
        build(conn, "reset --all" if everything else "reset", forget=everything)
    else:
        log.info("db/schema.sql is not there yet: no tables to reset; spool and mocks only")
    files = clear_spool()
    try:
        httpx.post(f"{config.MOCKS_URL}/mock/reset", timeout=5)
        mocks = "cleared"
    except httpx.HTTPError:
        mocks = "not answering"
    kept = 0
    if conn.execute("select to_regclass('keep.ai_calls')").fetchone()[0]:
        kept = conn.execute("select count(*) from keep.ai_calls").fetchone()[0]
    try:  # one reset.done event per client (events belong to a client)
        if not SCHEMA.exists():
            raise psycopg.errors.UndefinedTable("no schema")
        seed = built_hash(conn)[1] or "none"
        with conn.transaction():
            for (cid,) in conn.execute("select id from clients").fetchall():
                conn.execute("select set_config('app.client_id', %s, true)", (str(cid),))
                conn.execute("select event_add('reset.done', jsonb_build_object('seed_version', %s::text, 'kept_calls', %s::int))",
                             (seed, kept))
    except psycopg.Error as e:
        log.warning("reset.done event not stored (%s): %s", type(e).__name__, str(e).splitlines()[0])
    log.info("reset done: spool files removed %d, mocks %s, stored AI replies kept %d", files, mocks, kept)
    return 0


def real_mode_unsafe() -> str | None:
    """With AI_MODE=real (a paid key in play), refuse equal or local-only passwords (architecture report, backend 1)."""
    if os.environ.get("AI_MODE", "mock") != "real":
        return None
    values = [os.environ.get(n, "") for n in ("POSTGRES_PASSWORD", *config.PASSWORD_ENV.values())]
    if any(not v or v.startswith("local-only") for v in values):
        return "a database password is empty or a local-only default"
    if len(set(values)) < len(values):
        return "two database passwords are the same"
    return None


def run(args: list[str]) -> int:
    unsafe = real_mode_unsafe()
    if unsafe:
        log.error("AI_MODE=real refused: %s. Set DB_PASS_APP, DB_PASS_JOBS and DB_PASS_AI apart in .env.", unsafe)
        return 1
    conn = connect()
    ensure_logins(conn)
    if args and args[0] == "reset":
        try:
            return reset(conn, "--all" in args)
        except RuntimeError as e:
            log.error("reset failed, tables left as they were: %s", e)
            return 1
    if args:
        print("usage: python -m app init [reset [--all]]", file=sys.stderr)
        return 2
    if not SCHEMA.exists():
        log.info("db/schema.sql is not there yet: tables not built. The api answers health only.")
        return 0
    want = build_hash()
    have, _ = built_hash(conn)
    if have != want:
        try:
            build(conn, "database files changed" if have else "first build")
        except RuntimeError as e:
            log.error("build failed, tables left as they were: %s", e)
            return 1
    else:
        log.info("database files unchanged (%s): nothing to build", want[:12])
        if KEEP.exists():  # keep.sql runs on every start (data report): it only adds what is missing
            try:
                psql([KEEP])
            except RuntimeError as e:
                log.error("keep.sql failed: %s", e)
                return 1
    load_ledger(conn)
    return 0
