"""The one error shape (.agents/docs/architecture/api.md, section 4): {"error": {"code", "message"}}, plus
"field" when the refusal is about one field of the request. Never a stack trace."""
from fastapi.responses import JSONResponse

from app.core.errors import NOT_FOUND_TEXT
from app.core.errors import Refused as ApiError  # one class for routes and operations


def error(status: int, code: str, message: str, field: str | None = None, extra: dict | None = None,
          headers: dict | None = None) -> JSONResponse:
    body = {"code": code, "message": message}
    if field:
        body["field"] = field
    body.update(extra or {})
    return JSONResponse({"error": body}, status_code=status, headers={"Cache-Control": "no-store", **(headers or {})})


NOT_FOUND = ApiError(404, "not_found", NOT_FOUND_TEXT)
NOT_SIGNED_IN = ApiError(401, "not_signed_in", "Your session ended. Sign in again to continue.")
NOT_BUILT = ApiError(501, "not_built", "This part is not built yet.")
