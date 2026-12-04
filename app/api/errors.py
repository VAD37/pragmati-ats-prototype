"""The one error shape (docs/architecture/api.md, section 4): {"error": {"code", "message"}}. Never a stack trace."""
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status,
                        headers={"Cache-Control": "no-store"})


NOT_FOUND = ApiError(404, "not_found", "Nothing found.")
NOT_SIGNED_IN = ApiError(401, "not_signed_in", "Your session ended. Sign in again.")
NOT_BUILT = ApiError(501, "not_built", "This part is not built yet.")
