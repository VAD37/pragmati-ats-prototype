"""Settings from the environment. Each part gets only the names it needs (compose.yml)."""

import os
from pathlib import Path

ROOT = Path(os.environ.get("APP_ROOT", "/srv"))


def env(name: str, default: str = "") -> str:
    return os.environ.get(name, default)


def commit() -> str:
    try:
        return (ROOT / "version").read_text().strip()
    except OSError:
        return "unknown"


DB_HOST = env("DB_HOST", "db")
DB_PORT = int(env("DB_PORT", "5432"))
DB_NAME = env("POSTGRES_DB", "ats")
OWNER_USER = env("POSTGRES_USER", "ats")  # init only
APP_LOGIN = "app_login"
AI_LOGIN = "ai_login"
JOBS_LOGIN = "jobs_login"
PASSWORD_ENV = {APP_LOGIN: "DB_PASS_APP", AI_LOGIN: "DB_PASS_AI", JOBS_LOGIN: "DB_PASS_JOBS"}

SPOOL = Path(env("SPOOL_DIR", "/spool"))
MOCKS_URL = env("MOCKS_URL", "http://mocks:8001")
DB_DIR = ROOT / "db"


def dsn(user: str, password: str, app_name: str) -> str:
    from psycopg.conninfo import make_conninfo

    return make_conninfo(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=user,
        password=password,
        application_name=app_name,
        connect_timeout=5,
    )
