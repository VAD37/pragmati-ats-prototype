"""Database access for the running parts. One pool per process.

Every transaction takes one role and sets its facts (.agents/docs/architecture/tables.md, section 2):

    with tx("r_user", client_id=..., user_id=..., role="recruiter", unit_ids="a,b", pay_rank=6) as cur:
        cur.execute("select ...")

`api` logs in as app_login (DB_PASS_APP), `jobs` as jobs_login (DB_PASS_JOBS), `ai` as ai_login (DB_PASS_AI). The owner login is init's only.
"""

from __future__ import annotations

import os
from contextlib import contextmanager
from typing import Iterator

from psycopg import sql
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.core import config

_pool: ConnectionPool | None = None


def pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        login = os.environ.get("DB_LOGIN", config.APP_LOGIN)
        password = os.environ.get(config.PASSWORD_ENV.get(login, "DB_PASS_APP"), "")
        part = os.environ.get("APP_PART", "app")
        _pool = ConnectionPool(
            config.dsn(login, password, part),
            min_size=0,
            max_size=int(os.environ.get("DB_POOL_MAX", "4")),
            kwargs={"row_factory": dict_row, "autocommit": True},
            open=True,
            timeout=float(os.environ.get("DB_POOL_TIMEOUT", "5")),
        )
    return _pool


@contextmanager
def tx(db_role: str | None = None, /, **facts) -> Iterator:
    """One transaction as `db_role`, with `app.<name>` set for each fact. Rolls back on any error."""
    with pool().connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                if db_role:
                    cur.execute(sql.SQL("set local role {}").format(sql.Identifier(db_role)))
                for name, value in facts.items():
                    if value is None:
                        continue
                    if isinstance(value, (list, tuple)):
                        value = ",".join(str(v) for v in value)
                    cur.execute("select set_config(%s, %s, true)", (f"app.{name}", str(value)))
                yield cur


def ping() -> dict:
    """Does the database answer, and is the schema built? Never raises."""
    try:
        with pool().connection() as conn:
            # pg_catalog: readable by a login with no rights of its own.
            row = conn.execute(
                "select exists (select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n"
                " on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'meta') as schema_built"
            ).fetchone()
        return {"db": "up", "schema": "built" if row["schema_built"] else "missing"}
    except Exception as e:  # noqa: BLE001 - health must answer, whatever broke
        return {"db": "down", "schema": "unknown", "error": type(e).__name__}
