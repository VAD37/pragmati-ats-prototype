"""Mock email and notifications (DONE.md default 83): a message on screen and a line in the log; nothing is really sent.

Its listeners are the outbox's `feed` and `mail` (app/jobs/outbox.py, server-b's): they run only for a client that has
this module on. This package names it for `GET /api/modules`; it runs no code of its own.
"""

NAME = "mock_notify"
TITLE = "Email and notifications"
DESCRIPTION = (
    "Shows a message on screen and a line in the log when something needs a person, such as a link opened or "
    "answered. Nothing is really sent."
)
LAST = {"link.opened": "Told the sender a reviewer opened a link", "review.answered": "Told the sender a reviewer answered"}
