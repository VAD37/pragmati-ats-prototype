# Proxy image: Caddy with the built front end, the Caddyfile and the deployed commit baked in.
# Context is the repo root (compose.yml). proxy.Dockerfile.dockerignore keeps it to web/ (no node_modules, no dist),
# two deploy files and the git refs.
# Every commit changes /srv/deploy/version, so compose recreates the proxy on each deploy:
# a Caddyfile change always goes live, and GET /deploy-version says which commit the node built.

# 1. The front end, if web/ is in the repo; else a one-line placeholder page.
#    Plan hand-off 3: npm ci && npm run build into web/dist, no type check, Node heap 512 MB.
FROM node:22.12.0-bookworm-slim AS web
ARG WEB_BUILD=auto
WORKDIR /web
# The placeholder makes the copy valid when web/ is missing (the web* glob then matches nothing).
COPY deploy/placeholder.html web* ./
RUN set -eu; mkdir -p /out; \
    if [ "$WEB_BUILD" != "skip" ] && [ -f package.json ]; then \
      if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi; \
      NODE_OPTIONS=--max-old-space-size=512 npm run build; \
      cp -r dist/. /out/; \
    else \
      cp placeholder.html /out/index.html; \
    fi; \
    [ -f /out/index.html ]

# 2. The commit id.
FROM caddy:2.11.9-alpine AS version
COPY .git/HEAD /tmp/git/HEAD
COPY .git/refs /tmp/git/refs
# packed-refs exists only after a git gc; the bracket makes the copy optional.
COPY .git/packed-ref[s] /tmp/git/
RUN set -eu; cd /tmp/git; h=$(cat HEAD); \
    case "$h" in \
      "ref: "*) r=${h#ref: }; \
        if [ -f "$r" ]; then sha=$(cat "$r"); else sha=$(grep " $r\$" packed-refs | cut -d' ' -f1); fi ;; \
      *) sha=$h ;; \
    esac; \
    [ -n "$sha" ]; mkdir -p /srv/deploy; printf '%s\n' "$sha" > /srv/deploy/version

FROM caddy:2.11.9-alpine
COPY --from=web /out /srv/web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=version /srv/deploy /srv/deploy
