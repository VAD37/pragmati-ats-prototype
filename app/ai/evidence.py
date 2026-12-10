"""Bounded, masked evidence shared by AI screening and the local ATS matcher."""

from app.ai import calls, patterns


def masked_lines(cur, cv_id: str) -> list[tuple[str, str]] | None:
    """A whole CV or no evidence payload. The database withholds text exceeding the worker budget."""
    cur.execute("""select line_id, case when sum(octet_length(text) + octet_length(line_id) + 2) over () <= %s
                                 then text end as text
                     from (select line_id, text, page, line from cv_masked_lines l where cv_id = %s
                              and ai_visible and not held_back
                              and exists (select 1 from cv_masked m where m.cv_id = l.cv_id and m.scan_ok)
                            order by page, line limit %s) as visible
                    order by page, line""", (calls.MAX_REQUEST_BYTES, cv_id, calls.MAX_CV_LINES + 1))
    rows = cur.fetchall()
    if len(rows) > calls.MAX_CV_LINES or (rows and rows[0]["text"] is None):
        return None
    # Use today's instruction filter even for evidence masked by an older version.
    return [(r["line_id"], r["text"]) for r in rows if not patterns.is_instruction(r["text"])]
