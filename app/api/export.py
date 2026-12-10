"""Export a job's ranked, screened rows for a signed-in recruiter."""
import csv
import io
import re
from datetime import date
from urllib.parse import quote

from fastapi import APIRouter, Depends, Response
from psycopg import sql

from app.api.screening import BEST_FIRST_SQL, SCREENED_APPLICATIONS_SQL
from app.api.session import current, user_tx
from app.core import patterns
from app.core.ops.share import job_of

router = APIRouter()
# CVs often print portfolio URLs without the scheme or a www prefix.
DOMAIN_URL = re.compile(r"\b(?:[\w-]+\.)+(?:[a-z]{2,63}/[^\s]*|(?:com|net|org|io|dev|vn)\b)", re.I)
COLUMNS = ("Rank", "Name", "Title", "Years", "Fit", "Why", "Must-haves met", "Checked by",
           "Your call", "On shortlist", "Email", "Phone")


def _cell(value) -> str:
    text = " ".join(patterns.normalize_text(str(value if value is not None else "")).split())
    for pattern in (patterns.EMAIL, patterns.LINK, DOMAIN_URL, patterns.PHONE):
        text = pattern.sub("[hidden]", text)
    return "'" + text if text.startswith(("=", "+", "-", "@")) else text


def _csv(rows) -> bytes:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(COLUMNS)
    for rank, row in enumerate(rows, 1):
        checked = {"ai": "AI", "rules_only": "Keywords", "needs_person": "By hand"}[row["screened_by"]]
        musts = f"{row['met']} of {row['musts']}"
        why = f"Meets {musts} must-haves." if row["musts"] else "No must-haves checked."
        if row["short"]:
            why += " Short: " + row["short"]
        writer.writerow(_cell(value) for value in (
            rank, row["name"], row["title"], row["years"], (row["fit"] or "").title(), why, musts,
            checked, (row["decision"] or "").title(), "Yes" if row["shortlisted"] else "No", "", "",
        ))
    return buffer.getvalue().encode("utf-8-sig")


def _filename(title: str) -> str:
    safe = re.sub(r'[/\\:*?"<>|]', "_", _cell(title)).strip(". ")[:100] or "Job"
    return quote(f"{safe} {date.today().isoformat()}.csv", safe="")


@router.get("/api/jobs/{job_id}/export.csv")
def export_csv(job_id: str, facts: dict = Depends(current)):
    with user_tx(facts) as cur:
        job = job_of(cur, job_id)
        query = sql.SQL("""{} select p.name, r.card->>'title' as title, r.card->>'years' as years,
                               coalesce(a.person_band, a.band) as fit, a.screened_by,
                               a.decision, a.shortlisted,
                               summary.*
                        from scored a join persons p on p.id = a.person_id
                        left join cv_reads r on r.cv_id = a.cv_id
                        cross join lateral (
                            select count(*) as musts, count(*) filter (where v.result = 'met') as met,
                                   string_agg(c.text, '; ' order by c.position)
                                       filter (where v.result in ('not_found', 'partly')) as short
                            from verdicts v join criteria c on c.id = v.criterion_id and c.must
                            where v.application_id = a.id
                        ) summary
                        where a.job_id = %s and a.screened_by is not null
                        order by {}""").format(sql.SQL(SCREENED_APPLICATIONS_SQL), sql.SQL(BEST_FIRST_SQL))
        cur.execute(query, (job["id"],))
        rows = cur.fetchall()
    filename = _filename(job["title"])
    return Response(_csv(rows), media_type="text/csv; charset=utf-8", headers={
        "X-Row-Count": str(len(rows)),
        "Content-Disposition": f"attachment; filename*=UTF-8''{filename}", "X-Content-Type-Options": "nosniff",
    })
