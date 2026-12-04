#!/bin/sh
# Runs inside the deployer container. Polls GitHub with the read-only deploy key and redeploys on change.
set -u
cd "$REPO_DIR"

apk add --no-cache git openssh-client >/dev/null

export GIT_SSH_COMMAND="ssh -i /run/secrets/deploy_key -o IdentitiesOnly=yes -o UserKnownHostsFile=$REPO_DIR/deploy/github_known_hosts -o StrictHostKeyChecking=yes"
git config --global --add safe.directory "$REPO_DIR"

COMPOSE="docker compose --env-file .env -f deploy/compose.yml -p pragmati"
log() { echo "$(date -u +%FT%TZ) $*"; }

deploy() {
  # Everything except the deployer itself, so it does not restart mid-run.
  services=$($COMPOSE config --services | grep -vx deployer)
  # shellcheck disable=SC2086
  if $COMPOSE up -d --build --remove-orphans $services; then
    log "deployed $(git rev-parse --short HEAD)"
  else
    log "deploy FAILED at $(git rev-parse --short HEAD)"
  fi
}

log "deployer start, branch $DEPLOY_BRANCH, every ${POLL_SECONDS}s"
deploy
while :; do
  sleep "$POLL_SECONDS"
  if ! git fetch -q origin "$DEPLOY_BRANCH" 2>/tmp/fetch.err; then
    log "fetch failed: $(tail -1 /tmp/fetch.err)"; continue
  fi
  if [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
    git reset -q --hard FETCH_HEAD   # .env and other ignored files are kept
    log "new commit $(git rev-parse --short HEAD)"
    deploy
  fi
done
