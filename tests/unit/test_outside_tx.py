"""No outside call inside a transaction (gate 3, review item 9): app/api/common.py `outside_tx` and
app/core/modules.py `core.outside`. No database: the transaction is a stand-in that knows whether it is open."""
from __future__ import annotations

from contextlib import contextmanager

import pytest

from app.api import common
from app.core import modules
from app.core.module_api import OutsideDown


class Tx:
    """Stands in for user_tx: counts transactions and knows whether one is open."""

    def __init__(self) -> None:
        self.open, self.begun, self.committed = False, 0, 0

    @contextmanager
    def __call__(self, facts: dict):
        self.open, self.begun = True, self.begun + 1
        try:
            yield object()
            self.committed += 1
        finally:
            self.open = False


@pytest.fixture
def tx(monkeypatch: pytest.MonkeyPatch) -> Tx:
    t = Tx()
    monkeypatch.setattr(common, "user_tx", t)
    return t


def ask(facts: dict, name: str, sub: str = ""):
    """What core.outside does for a module: the fetched answer, or NeedOutside."""
    fetched = facts.get("outside")
    if not isinstance(fetched, dict) or (name, sub) not in fetched:
        raise modules.NeedOutside(name, sub, {"base": "mock", "path": "/mock/hr/positions"})
    if fetched[(name, sub)] == modules.DOWN:
        raise OutsideDown(name)
    return fetched[(name, sub)]


def test_the_outside_call_is_made_with_no_transaction_open(tx: Tx, monkeypatch: pytest.MonkeyPatch) -> None:
    calls = []

    def fetch(need: modules.NeedOutside):
        assert not tx.open, "the outside system was called inside an open transaction"
        calls.append(need.key)
        return {"position_id": need.sub, "status": "budgeted"}

    monkeypatch.setattr(modules, "fetch_outside", fetch)
    writes = []

    def action(cur, facts):
        pos = ask(facts, "job_refs", "POS-1")
        writes.append(pos["position_id"])  # the write happens only once the answer is there
        return "made"

    assert common.outside_tx({"client_id": "c"}, action) == "made"
    assert calls == [("job_refs", "POS-1")]
    assert (tx.begun, tx.committed) == (2, 1), "the first transaction ends with nothing written; the second commits"
    assert writes == ["POS-1"]


def test_two_systems_are_fetched_one_after_the_other(tx: Tx, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(modules, "fetch_outside", lambda need: {"from": need.name})

    def action(cur, facts):
        return ask(facts, "job_refs")["from"] + "+" + ask(facts, "payroll", "x")["from"]

    assert common.outside_tx({}, action) == "job_refs+payroll"
    assert (tx.begun, tx.committed) == (3, 1)


def test_an_action_that_asks_nothing_runs_once(tx: Tx, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(modules, "fetch_outside", lambda need: pytest.fail("nothing to fetch"))
    assert common.outside_tx({}, lambda cur, facts: 7) == 7
    assert (tx.begun, tx.committed) == (1, 1)


def test_a_system_that_is_down_is_told_inside_the_next_transaction(tx: Tx, monkeypatch: pytest.MonkeyPatch) -> None:
    def down(conn, name, sub):
        assert not tx.open
        raise OutsideDown(name)

    monkeypatch.setattr(modules, "_outside", down)
    with pytest.raises(OutsideDown):
        common.outside_tx({}, lambda cur, facts: ask(facts, "job_refs"))
    assert (tx.begun, tx.committed) == (2, 0)


def test_the_callers_facts_are_not_changed(tx: Tx, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(modules, "fetch_outside", lambda need: {})
    facts = {"client_id": "c"}
    common.outside_tx(facts, lambda cur, f: ask(f, "job_refs"))
    assert facts == {"client_id": "c"}


def test_a_module_that_never_stops_asking_ends_in_a_refusal(tx: Tx, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(modules, "fetch_outside", lambda need: {})
    n = iter(range(100))
    with pytest.raises(common.ApiError) as e:
        common.outside_tx({}, lambda cur, facts: ask(facts, "job_refs", f"p{next(n)}"))
    assert e.value.status == 503 and e.value.code == "outside_system_down"
    assert tx.committed == 0


class Cur:
    """A cursor that answers the three reads _core makes."""

    def __init__(self) -> None:
        self.last = ""

    def execute(self, q: str, args=()) -> None:
        self.last = q

    def fetchone(self):
        if "from clients" in self.last:
            return {"code": "acme", "module": "acme"}
        return {"value": {"job_refs": {"base": "mock", "path": "/mock/hr/positions", "label": "The HR system"}}}


def test_core_outside_reads_fetched_answers_only(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(modules.httpx, "get", lambda *a, **k: pytest.fail("called out from inside the transaction"))
    core = modules._core(Cur(), {"client_id": "c"}, None)
    with pytest.raises(modules.NeedOutside) as e:
        core.outside("job_refs", "POS-1")
    assert e.value.key == ("job_refs", "POS-1") and e.value.conn["path"] == "/mock/hr/positions"
    core = modules._core(Cur(), {"client_id": "c", "outside": {("job_refs", "POS-1"): {"grade": "G5"}}}, None)
    assert core.outside("job_refs", "POS-1") == {"grade": "G5"}
    with pytest.raises(modules.NeedOutside):
        core.outside("job_refs", "POS-2")
    core = modules._core(Cur(), {"client_id": "c", "outside": {("job_refs", ""): modules.DOWN}}, None)
    with pytest.raises(OutsideDown):
        core.outside("job_refs")


def test_the_lease_outlasts_the_longest_outside_wait_by_30_seconds() -> None:
    from app.ai import client
    from app.core import queue
    from app.jobs import intake

    longest = max(client.REAL_SECONDS, modules.OUTSIDE_SECONDS, intake.CHILD_SECONDS)
    assert queue.LEASE_SECONDS - longest >= 30, (queue.LEASE_SECONDS, longest)
