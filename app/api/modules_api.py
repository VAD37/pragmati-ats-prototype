"""GET /api/modules: the signed-in client's modules (api.md section 7)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.session import current, user_tx
from app.core.ops import modules_ops

router = APIRouter()


@router.get("/api/modules")
def modules_list(facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        items = modules_ops.list_modules(cur, facts)
    return {"items": items, "total": len(items)}
