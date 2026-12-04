"""Mock email and notifications (DONE.md default 83): a message on screen and a line in the log; nothing is really sent.

Its listener is the outbox's `mail` (app/jobs/outbox.py): the notice in the sender's message box, only for a client
that has this module on. The "Recent" feed and the bell are core (listener `feed`), the same for every client. This
package names the module for `GET /api/modules`; it runs no code of its own.
"""

NAME = "mock_notify"
TITLE = "Email and notifications"
DESCRIPTION = (
    "Shows a message on screen and a line in the log when something needs a person, such as a link opened or "
    "answered. Nothing is really sent."
)
LAST = {"link.opened": "Told the sender a reviewer opened a link", "review.answered": "Told the sender a reviewer answered"}
