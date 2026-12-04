"""The one refusal an operation raises. `api` turns it into {"error": {"code", "message"}} (api.md section 4)."""


class Refused(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(code)
        self.status, self.code, self.message = status, code, message


NOT_FOUND = Refused(404, "not_found", "Nothing found.")
ROLE = Refused(403, "role_not_allowed", "This action is not open to your role. Ask an admin if you need it.")
WRITERS = ("recruiter", "admin")


def uid(value) -> str:
    """A uuid from a request, or 404: a bad id and a hidden id look the same."""
    import uuid

    try:
        return str(uuid.UUID(str(value)))
    except (ValueError, TypeError):
        raise NOT_FOUND


def need_writer(facts: dict) -> None:
    if facts.get("role") not in WRITERS:
        raise ROLE
