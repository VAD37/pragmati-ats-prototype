"""The numbers panel (DONE@d995f05 step P3, default 16): for each pick, today, target and what this product measured.

The lines (today, target, which measure) are the client's own: its module's `numbers.py` holds them as plain data
(app/modules/<client>/numbers.py, no code). The core knows only how to measure each named measure from stored events
and rows, and to label every figure: `quoted` for a handout figure, `target`, `measured`, `projection`. A projection
is never called measured. Nothing here is written; every call recomputes.
"""

from __future__ import annotations

import importlib

UNIT_SECONDS = {"days": 86400.0, "hours": 3600.0, "minutes": 60.0}


def _lines(cur, facts: dict) -> list[dict]:
    """The lines of every module of the client that holds a `numbers.py` (plain data, `NUMBERS = [...]`)."""
    from app.core import modules
    from app.modules import BY_NAME

    out: list[dict] = []
    for name, _cfg, _on, _pos in modules.client_modules(cur, facts):
        path = BY_NAME.get(name)
        if not path:
            continue
        try:
            out.extend(importlib.import_module(path + ".numbers").NUMBERS)
        except (ImportError, AttributeError):
            continue
    return out


# ---------------------------------------------------------------- the measures: (value in seconds/count/usd, basis)
def _span_of_runs(cur, source_kind: str | None = None):
    """The newest finished upload run, counted as its events count it: from its first `run.received` to its
    `run.finished` (the run row's creation is not the start: the run waits for files before the first one arrives)."""
    cur.execute(
        """select extract(epoch from (f.at - r0.at)) as v, r.total from runs r
                   join lateral (select min(at) as at from events where run_id = r.id and name = 'run.received') r0 on true
                   join lateral (select max(at) as at from events where run_id = r.id and name = 'run.finished') f on true
                   where r.kind = 'upload' and r.status = 'done' and r.done_at is not null and r.total > 0
                     and r0.at is not null and f.at is not null
                     and (%s::text is null or (select kind from sources where id = r.source_id) = %s)
                   order by r.done_at desc limit 1""",
        (source_kind, source_kind),
    )
    return cur.fetchone()


def _batch_seconds(cur):
    r = _span_of_runs(cur)
    return (
        (float(r["v"]), f"the last finished upload run, {r['total']} CVs, first file received to run end")
        if r
        else (None, "no upload run has finished yet")
    )


def _import_seconds(cur):
    r = _span_of_runs(cur, "job_board")
    return (
        (float(r["v"]), f"the last finished run from a job board, {r['total']} CVs")
        if r
        else (None, "no run from a job board has finished yet")
    )


def _max_cvs_in_run(cur):
    cur.execute("select max(total) as v from runs where status = 'done'")
    r = cur.fetchone()
    return (float(r["v"]), "the largest finished run") if r and r["v"] else (None, "no run has finished yet")


def _max_chars_read(cur):
    cur.execute("select max(n) as v from (select sum(length(text)) as n from cv_text group by cv_id) x")
    r = cur.fetchone()
    return (float(r["v"]), "the longest CV text stored, in full") if r and r["v"] else (None, "no CV has been read yet")


def _cost_per_run(cur):
    cur.execute("""select r.id, r.total, coalesce((select sum(u.cost_usd) from keep.ai_usage u where u.run_id = r.id), 0) as usd
                   from runs r where r.kind = 'upload' and r.status = 'done' and r.total > 0
                   order by r.done_at desc limit 1""")
    r = cur.fetchone()
    return (
        (float(r["usd"]), f"the last finished upload run, {r['total']} CVs, summed from stored AI usage")
        if r
        else (None, "no upload run has finished yet")
    )


def _redaction_seconds(cur):
    cur.execute("""select extract(epoch from (hidden_at - received_at)) as v, total from runs
                   where hidden_at is not null and received_at is not null and total > 0
                   order by created_at desc limit 1""")
    r = cur.fetchone()
    return (
        (float(r["v"]), f"the last run, {r['total']} CVs, from received to identity hidden")
        if r and r["v"] is not None
        else (None, "no run has reached the identity step yet")
    )


def _link_answer_seconds(cur):
    cur.execute("""select extract(epoch from (min(a.at) - m.at)) as v from events m
                   join events a on a.link_id = m.link_id and a.name = 'review.answered' and a.at >= m.at
                   where m.name = 'link.made' group by m.id, m.at order by m.at desc limit 1""")
    r = cur.fetchone()
    return (
        (float(r["v"]), "the last link: sent to its first answer")
        if r and r["v"] is not None
        else (None, "no link has been answered yet")
    )


def _packet_seconds(cur):
    cur.execute("""select extract(epoch from (m.at - min(s.at))) as v from events m
                   join events s on s.job_id = m.job_id and s.name = 'shortlist.changed' and s.at <= m.at
                   where m.name = 'link.made' group by m.id, m.at order by m.at desc limit 1""")
    r = cur.fetchone()
    return (
        (float(r["v"]), "the last link: first person added to the shortlist to the link sent")
        if r and r["v"] is not None
        else (None, "no link has been sent yet")
    )


MEASURES = {
    "batch_seconds": _batch_seconds,
    "import_seconds": _import_seconds,
    "max_cvs_in_run": _max_cvs_in_run,
    "max_chars_read": _max_chars_read,
    "cost_per_run": _cost_per_run,
    "redaction_seconds": _redaction_seconds,
    "link_answer_seconds": _link_answer_seconds,
    "packet_seconds": _packet_seconds,
}


def _figure(value, unit: str):
    if value is None:
        return None
    return round(value / UNIT_SECONDS[unit], 4) if unit in UNIT_SECONDS else round(value, 4)


def numbers(cur, facts: dict) -> list[dict]:
    out = []
    for ln in _lines(cur, facts):
        unit = ln.get("unit") or "count"
        fn = MEASURES.get(str(ln.get("measure") or ""))
        raw, basis = fn(cur) if fn else (None, "no measure for this line")
        # a time measure comes back in seconds; everything else is already in its own unit
        seconds_based = str(ln.get("measure", "")).endswith("_seconds")
        value = _figure(raw, unit) if seconds_based else (None if raw is None else round(raw, 4))
        today, target = ln.get("today") or {}, ln.get("target") or {}
        item = {
            "id": ln["id"],
            "pick": ln.get("pick"),
            "flow": ln.get("flow"),
            "label": ln.get("label"),
            "unit": unit,
            "today": {
                "value": today.get("value"),
                "text": today.get("text"),
                "label": "quoted",
                "source": today.get("source"),
            },
            "target": {
                "value": target.get("value"),
                "text": target.get("text"),
                "label": "target",
                "source": target.get("source"),
            },
            "measured": {"value": value, "label": "measured", "basis": basis},
        }
        # Days or hours saved are a projection: today minus target, if every batch met the target. Never "measured".
        if today.get("value") is not None and target.get("value") is not None and ln.get("saves", True):
            item["projection"] = {
                "value": round(today["value"] - target["value"], 4),
                "label": "projection",
                "how": f"today minus target, in {unit}, for each batch, if the target is met",
            }
        out.append(item)
    return out
