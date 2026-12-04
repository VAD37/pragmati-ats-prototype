"""One image, five ways to start it: python -m app api|jobs|ai|mocks|init [reset [--all]].
`python -m app reset [--all]` is the same as `init reset`."""
import logging
import os
import sys

PARTS = ("api", "jobs", "ai", "mocks", "init")


def main() -> int:
    part = sys.argv[1] if len(sys.argv) > 1 else "api"
    if part == "reset":  # `docker compose run --rm init reset [--all]` replaces the command [init] with [reset]
        sys.argv[1:2] = ["init", "reset"]
        part = "init"
    if part not in PARTS:
        print(f"usage: python -m app {'|'.join(PARTS)}", file=sys.stderr)
        return 2
    os.environ.setdefault("APP_PART", part)
    logging.basicConfig(level=logging.INFO, format=f"%(asctime)s {part} %(levelname)s %(message)s")
    if part == "api":
        from app.api.server import run
    elif part == "jobs":
        from app.jobs.worker import run
    elif part == "mocks":
        from app.mocks.server import run
    elif part == "init":
        from app.init.run import run
    else:
        try:
            from app.ai.service import run
        except ImportError:
            from app.core.idle import run
    return run(sys.argv[2:]) or 0


if __name__ == "__main__":
    sys.exit(main())
