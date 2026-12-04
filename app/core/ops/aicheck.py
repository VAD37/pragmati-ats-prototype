"""The AI check (step 8): the golden set of a client and the rounds that measure the product against it.

set_golden(cur, facts, pairs) -> count   store the expected band of a CV on a job (database function golden_pair_set)
                                         and write one golden.stored event naming the user
start_round(cur, facts)       -> dict    queue one `ai_eval` work row for the client's golden pairs and write one
                                         eval.started event naming the user (a number only, no text)
read(cur)                     -> dict    the page's shape: the pass line, the golden set count, the rounds oldest first

A round is run by the AI part (app/ai/work.py, `ai_eval`): it holds no personal data and no client word.
"""

from __future__ import annotations

import psycopg

from app.core import queue
from app.core.errors import Refused, uid
from app.core.runstate import event

BANDS = ("strong", "good", "partial", "low")
PASS_LINE_PCT = 60
MAX_PAIRS = 100


def set_golden(cur, facts: dict, pairs: object) -> int:
    if not isinstance(pairs, list) or not pairs or len(pairs) > MAX_PAIRS:
        raise Refused(422, "bad_request", f"Send 1 to {MAX_PAIRS} pairs, each with a CV, a job and a band.", "pairs")
    done = 0
    for p in pairs:
        if not isinstance(p, dict) or p.get("band") not in BANDS:
            raise Refused(422, "bad_request", "Each pair needs a band: strong, good, partial or low.", "band")
        cv, job = uid(p.get("cv_id")), uid(p.get("job_id"))
        cur.execute("savepoint g")
        try:
            cur.execute("select golden_pair_set(%s::uuid, %s::uuid, %s) as id", (cv, job, p["band"]))
        except psycopg.errors.NoDataFound:
            cur.execute("rollback to savepoint g")
            raise Refused(
                404, "not_found", "A CV or a job of the list was not found. Check the list and try again.", "pairs"
            ) from None
        cur.execute("release savepoint g")
        done += 1
    event(cur, "golden.stored", {"pairs": done, "model": "expected_bands", "cost_usd": 0})
    return done


def start_round(cur, facts: dict) -> dict:
    cur.execute("select count(*) as n from keep.golden_pairs")
    pairs = cur.fetchone()["n"]
    if not pairs:
        raise Refused(
            409, "no_golden_set", "There is no golden set yet. Store the golden pairs first, then start a check."
        )
    cur.execute("select coalesce(max(round), 0) + 1 as n from keep.eval_runs")
    nxt = cur.fetchone()["n"]
    # the same key twice is one row: two clicks at once start one round
    queue.add(
        cur, "ai_eval", f"ai_eval:{facts['client_id']}:{nxt}", {"pairs": pairs, "started_by": str(facts["user_id"])}
    )
    event(cur, "eval.started", {"pairs": pairs})
    return {"queued": True, "round": nxt, "pairs": pairs}


def _pct(n, d) -> float:
    return round(100 * (n or 0) / d, 1) if d else 0


def read(cur) -> dict:
    cur.execute("""select count(*) as pairs, max(model) as model, coalesce(sum(cost_usd), 0) as cost_usd,
                          max(stored_at) as stored_at from keep.golden_pairs""")
    g = cur.fetchone()
    cur.execute("select * from keep.eval_runs order by round, at")
    rounds = []
    for r in cur.fetchall():
        pairs = r["pairs"] or 0
        site = (
            r.get("client_id") is None
        )  # a round of the site (evals/run.py --store): every client sees its rates only
        mode = r["mode"]
        if site and mode == "mock" and r["model"] not in (None, "mock"):
            mode = "real"  # stored before the column existed or without it: the model says what answered
        rounds.append(
            {
                "round": r["round"],
                "at": r["at"],
                "what_changed": "" if site else r["what_changed"] or "",
                "pairs": pairs,
                "same_band_pct": _pct(r["same_band"], pairs),
                "within_one_pct": _pct(r["within_one"], pairs),
                "per_criterion_pct": _pct(r["verdicts_same"], r["verdicts_total"]),
                "hidden_kept": r["hidden_kept"] or 0,
                "hidden_total": r["hidden_total"] or 0,
                "cost_usd": 0.0 if site else float(r["cost_usd"] or 0),
                "site": site,
                "mode": mode,
                "model": r["model"],
                "prompt_version": r["prompt_version"],
            }
        )
    golden = (
        {"pairs": g["pairs"], "model": g["model"], "cost_usd": float(g["cost_usd"]), "stored_at": g["stored_at"]}
        if g and g["pairs"]
        else None
    )
    return {"pass_line_pct": PASS_LINE_PCT, "golden": golden, "rounds": rounds}
