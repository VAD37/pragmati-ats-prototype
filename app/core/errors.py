"""The one refusal an operation raises. `api` turns it into {"error": {"code", "message", "field"?}} (api.md
section 4). `field` names the one request field a refusal is about, so a form can put the text beside it.
Texts follow .agents/docs/product/messages.md by code."""


class Refused(Exception):
    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        field: str | None = None,
        extra: dict | None = None,
        headers: dict | None = None,
    ):
        super().__init__(code)
        self.status, self.code, self.message, self.field = status, code, message, field
        self.headers = headers or {}  # answer headers, e.g. Retry-After on a 429
        self.extra = extra or {}  # more codes for the error object (confirm_needed: module, reason)


NOT_FOUND_TEXT = "Nothing found. Check the search, or go back to the list."
NOT_FOUND = Refused(404, "not_found", NOT_FOUND_TEXT)


def uid(value) -> str:
    """A uuid from a request, or 404: a bad id and a hidden id look the same."""
    import uuid

    try:
        return str(uuid.UUID(str(value)))
    except (ValueError, TypeError):
        raise NOT_FOUND


def blocked(cur, kind: str, q) -> None:
    """Nothing found: store one access.blocked event when something exists outside the caller's scope.
    The database function decides and writes (tables.md, hidden_match); the caller learns nothing. It runs in its
    own short transaction with the same facts, so the event stays when the request then answers 404."""
    if not q:
        return
    from app.core import db

    cur.execute("""select current_setting('app.client_id', true) as c, current_setting('app.user_id', true) as u,
                          current_setting('app.role', true) as r, current_setting('app.unit_ids', true) as n,
                          current_setting('app.pay_rank', true) as p""")
    f = cur.fetchone()
    with db.tx(
        "r_user",
        client_id=f["c"] or None,
        user_id=f["u"] or None,
        role=f["r"] or None,
        unit_ids=f["n"] or None,
        pay_rank=f["p"] or None,
    ) as c2:
        c2.execute("select hidden_match(%s, %s)", (kind, str(q)[:200]))
