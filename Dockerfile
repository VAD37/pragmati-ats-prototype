# The back-end image: one codebase, started as api, jobs, ai, mocks or init (python -m app <part>).
# Context is the repo root; .dockerignore keeps it to app/, db/, evals/ (ledger, prompts, spike replies),
# fixtures/seed/, the CV generator's sources and base CVs, and the git refs that name the commit. db/ and fixtures/ may be missing: the build still works.

FROM python:3.11.11-slim-bookworm AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
# psql runs the data owner's SQL files exactly as written (init).
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client \
 && rm -rf /var/lib/apt/lists/*
# Every package, with its hash, from uv.lock (pyproject.toml has the line that writes this file). uv does not run here.
# Ready-made wheels only: no compiler on the node, a missing arm64 wheel fails here plainly.
# Fallback if a hash or wheel ever fails on the node: install app/requirements.txt (same direct pins, no hashes).
COPY requirements.lock.txt /tmp/requirements.lock.txt
RUN pip install --require-hashes --only-binary=:all: -r /tmp/requirements.lock.txt && rm /tmp/requirements.lock.txt

# The sample CV pool the mock import draws from (fixtures/pool/<client>/: PDFs and manifest.json). It is not in git: made here.
# Two stages so the slow part is cached: the npm install reruns only when fixtures/cvs/package*.json change, the generator
# only when generate.mjs or lib/ change. A generator error fails the build. Same image on linux/amd64 and linux/arm64
# (@napi-rs/canvas ships a prebuilt binary for each; no scripts run, no compiler).
FROM node:23.11.1-bookworm-slim AS pool-deps
WORKDIR /f/fixtures/cvs
COPY fixtures/cvs/package.json fixtures/cvs/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM pool-deps AS pool
COPY fixtures/cvs/generate.mjs ./
COPY fixtures/cvs/lib ./lib
# If the committed generator has no --only-pool yet, the stage makes an empty pool and says so; with the flag, any error fails the build.
RUN set -eu; if grep -q -- '--only-pool' generate.mjs; then node generate.mjs --only-pool;     else echo "NOTE: generate.mjs has no --only-pool: sample pool skipped" >&2; mkdir -p /f/fixtures/pool; fi

# Everything the filter lets through, plus empty folders for the parts other roles have not written yet.
FROM base AS src
COPY . /src
RUN mkdir -p /src/db /src/evals /src/fixtures/seed /src/fixtures/cvs/files \
 && set -eu; cd /src/.git; h=$(cat HEAD); \
    case "$h" in \
      "ref: "*) r=${h#ref: }; \
        if [ -f "$r" ]; then sha=$(cat "$r"); else sha=$(grep " $r\$" packed-refs | cut -d' ' -f1); fi ;; \
      *) sha=$h ;; \
    esac; \
    printf '%s\n' "${sha:-unknown}" > /src/version

FROM base
WORKDIR /srv
# Volumes mounted here start owned by the app user.
RUN mkdir -p /spool /data/ai && chown 10001:10001 /spool /data/ai
COPY --from=src /src/db /srv/db
COPY --from=src /src/evals /srv/evals
COPY --from=src /src/fixtures/seed /srv/fixtures/seed
# The tracked base CVs (repeats for the mock import) and the made pool.
COPY --from=src /src/fixtures/cvs/files /srv/fixtures/cvs/files
COPY --from=src /src/fixtures/cvs/manifest.json /srv/fixtures/cvs/manifest.json
COPY --from=pool /f/fixtures/pool /srv/fixtures/pool
COPY --from=src /src/app /srv/app
COPY --from=src /src/version /srv/version
USER 10001
ENTRYPOINT ["python", "-m", "app"]
CMD ["api"]
