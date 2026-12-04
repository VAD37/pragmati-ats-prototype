"""Every route of .agents/docs/architecture/api.md that is not built yet answers 501 `not_built` in the error shape.

Building a route: write it in its own module, include its router in server.py BEFORE this one, and delete its line here.
"""
from fastapi import APIRouter

from app.api.errors import NOT_BUILT

ROUTES = """
"""


def not_built():
    raise NOT_BUILT


def router(built: set[tuple[str, str]]) -> APIRouter:
    """`built` holds (method, path) pairs already served by real routes; those are skipped."""
    r = APIRouter()
    for line in ROUTES.strip().splitlines():
        method, path = line.split()
        if (method, path) in built:
            continue
        r.add_api_route(path, not_built, methods=[method], include_in_schema=False,
                        name=f"todo {method} {path}")
    return r
