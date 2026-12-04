"""Prometheus counters. Labels: part, run, stage, client code, outcome only (system-map.md section 6).

With PROMETHEUS_MULTIPROC_DIR set (api runs 2 processes), /metrics sums every process.
"""
import os

from prometheus_client import CollectorRegistry, Counter, Gauge, Histogram, make_asgi_app, multiprocess

REQUESTS = Counter("app_requests_total", "Requests answered", ["part", "stage", "outcome"])
LATENCY = Histogram("app_request_seconds", "Time to answer", ["part", "stage"],
                    buckets=(0.025, 0.05, 0.1, 0.25, 0.45, 0.75, 1.2, 2.5, 5, 10))
WORK = Counter("app_work_total", "Work rows finished", ["part", "stage", "outcome"])
WORK_SECONDS = Histogram("app_work_seconds", "Time per work row", ["part", "stage"],
                         buckets=(0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 60))
MEMORY = Gauge("app_memory_bytes", "This part's memory use and limit, from its cgroup", ["part", "stage"],
               multiprocess_mode="max")


def _read(path: str) -> int | None:
    try:
        v = open(path).read().strip()
        return None if v == "max" else int(v)
    except (OSError, ValueError):
        return None


def _cache(path: str = "/sys/fs/cgroup/memory.stat") -> int:
    """File cache the kernel can drop at any time (files read or written, such as the upload spool). It is counted in
    memory.current, so a part that wrote files looked full whatever it held: the reading leaves it out, as `docker stats` does."""
    try:
        for line in open(path):
            if line.startswith("inactive_file "):
                return int(line.split()[1])
    except (OSError, ValueError, IndexError):
        return 0
    return 0


def sample_memory(part: str) -> None:
    used, limit = _read("/sys/fs/cgroup/memory.current"), _read("/sys/fs/cgroup/memory.max")
    if used is not None:
        used = max(0, used - _cache())
    if used is not None:
        MEMORY.labels(part, "used").set(used)
    if limit is not None:
        MEMORY.labels(part, "limit").set(limit)


def metrics_app():
    part = os.environ.get("APP_PART", "app")
    if os.environ.get("PROMETHEUS_MULTIPROC_DIR"):
        os.makedirs(os.environ["PROMETHEUS_MULTIPROC_DIR"], exist_ok=True)
        registry = CollectorRegistry()
        multiprocess.MultiProcessCollector(registry)
        inner = make_asgi_app(registry=registry)
    else:
        inner = make_asgi_app()

    async def app(scope, receive, send):
        sample_memory(part)
        await inner(scope, receive, send)

    return app
