"""A request body the routes read key by key: any JSON object, nothing else. Each operation checks its own keys and
answers `bad_request` with the `field` it is about, so the shape is not repeated as a model per route."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class Obj(BaseModel):
    model_config = ConfigDict(extra="allow")


def fields(o: Obj | None) -> dict:
    """The keys the caller sent, as a plain mapping (an absent body is an empty one)."""
    return o.model_dump(exclude_unset=True) if o else {}
