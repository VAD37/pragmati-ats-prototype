#!/bin/sh
# Runs inside the deployer container (uid 1000). Polls GitHub with the read-only deploy key and redeploys on change.
set -u
# The branch to follow. main today; `live` (moved by CI only when every check passes) once the node's .env says
# DEPLOY_BRANCH=live. See deploy/CLAUDE.md for the one command that flips it.
DEPLOY_BRANCH="${DEPLOY_BRANCH:-main}"

# True when every changed path is docs: under .agents/, docs/ or sources/, or a .md file, except evals/prompts/
# (the AI prompts are .md files the image reads). The same rule is in scripts/deploy-check.mjs: keep them equal.
docs_only() {
  [ -n "$1" ] || return 1
  printf '%s\n' "$1" | grep -q '^evals/prompts/' && return 1
  ! printf '%s\n' "$1" | grep -qvE '^(\.agents|docs|sources)/|\.md$'
}

# Dry run of the rule, anywhere: sh deploy/deployer.sh --docs-only-test <from> <to>
if [ "${1:-}" = "--docs-only-test" ]; then
  if docs_only "$(git diff --name-only "$2" "$3")"; then echo "skip: docs only"; else echo "build"; fi
  exit 0
fi

cd "$REPO_DIR"

export GIT_SSH_COMMAND="ssh -i /run/secrets/deploy_key -o IdentitiesOnly=yes -o UserKnownHostsFile=$REPO_DIR/deploy/github_known_hosts -o StrictHostKeyChecking=yes"
git config --global --add safe.directory "$REPO_DIR"

COMPOSE="docker compose --env-file .env -f deploy/compose.yml -p pragmati"
STATUS=/tmp/status
log() { echo "$(date -u +%FT%TZ) $*"; }

# Builds run in this capped BuildKit container, not in dockerd, so a build cannot eat the host's RAM.
BUILDER=pragmati-builder
docker buildx inspect "$BUILDER" >/dev/null 2>&1 || \
  docker buildx create --name "$BUILDER" --driver docker-container \
    --driver-opt memory=768m --driver-opt memory-swap=768m --driver-opt cpuset-cpus=0-2 >/dev/null
export BUILDX_BUILDER="$BUILDER"

deploy() {
  # Everything except the deployer itself, so it does not restart mid-run.
  services=$($COMPOSE config --services | grep -vx deployer)
  # shellcheck disable=SC2086
  if $COMPOSE up -d --build --remove-orphans $services; then
    log "deployed $(git rev-parse --short HEAD)"
    echo "ok $(git rev-parse --short HEAD)" > "$STATUS"
    # Tidy up: old images of this project and build cache over 2 GB.
    docker image prune -f --filter "label=com.docker.compose.project=pragmati" >/dev/null 2>&1
    docker buildx prune -f --builder "$BUILDER" --keep-storage 2gb >/dev/null 2>&1
  else
    log "deploy FAILED at $(git rev-parse --short HEAD)"
    echo "fail $(git rev-parse --short HEAD)" > "$STATUS"
  fi
  docker buildx stop "$BUILDER" >/dev/null 2>&1   # free its RAM until the next build
}

log "deployer start, branch $DEPLOY_BRANCH, every ${POLL_SECONDS}s"
deploy
while :; do
  sleep "$POLL_SECONDS"
  if ! git fetch -q origin "$DEPLOY_BRANCH" 2>/tmp/fetch.err; then
    log "fetch failed: $(tail -1 /tmp/fetch.err)"; continue
  fi
  if [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
    changed=$(git diff --name-only HEAD FETCH_HEAD)
    git reset -q --hard FETCH_HEAD   # .env and other ignored files are kept
    log "new commit $(git rev-parse --short HEAD)"
    # Docs-only push after a good deploy: no rebuild. /deploy-version keeps showing the last built commit.
    if docs_only "$changed" && grep -q '^ok' "$STATUS" 2>/dev/null; then
      log "deployed $(git rev-parse --short HEAD) skipped: docs only (running build stays $(cut -d' ' -f2 "$STATUS"))"
      touch "$STATUS"
      continue
    fi
    deploy
    if echo "$changed" | grep -qE '^deploy/(deployer\.(sh|Dockerfile)|compose\.yml)$'; then
      log "NOTE: deploy files changed; if the deployer itself changed, run on the node: docker compose --env-file .env -f deploy/compose.yml -p pragmati up -d --build deployer"
    fi
  fi
  touch "$STATUS"   # heartbeat for the healthcheck
done
