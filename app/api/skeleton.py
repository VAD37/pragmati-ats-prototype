"""Every route of .agents/docs/architecture/api.md that is not built yet answers 501 `not_built` in the error shape.

Building a route: write it in its own module, include its router in server.py BEFORE this one, and delete its line here.
"""
from fastapi import APIRouter

from app.api.errors import NOT_BUILT

ROUTES = """
PUT /api/applications/{id}/shortlist
POST /api/jobs/{id}/shortlist/hide-identity
GET /api/jobs/{id}/shortlist
GET /api/reviewers
POST /api/jobs/{id}/links
GET /api/links
POST /api/links/{id}/take-back
POST /api/guest/open
GET /api/guest/shortlist
GET /api/guest/people/{n}
POST /api/guest/people/{n}/answer
GET /api/guest/people/{n}/original
GET /api/needs-you
POST /api/links/{id}/confirm
POST /api/persons/{id}/erase
GET /api/erasure-receipts
GET /api/ops
GET /api/numbers
POST /api/applications/{id}/status
GET /api/recent
POST /api/recent
POST /api/jobs/{id}/apply-held
GET /api/cvs/{id}/fits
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
