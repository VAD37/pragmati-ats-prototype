# Proxy image: Caddy with the Caddyfile and the deployed commit baked in.
# Context is the repo root (see compose.yml). proxy.Dockerfile.dockerignore keeps it to a few small files.
# Every commit changes /srv/deploy/version, so compose recreates the proxy on each deploy:
# a Caddyfile change always goes live, and GET /deploy-version says which commit the node built.
FROM caddy:2.11.9-alpine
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
    [ -n "$sha" ]; mkdir -p /srv/deploy; printf '%s\n' "$sha" > /srv/deploy/version; rm -rf /tmp/git
COPY deploy/Caddyfile /etc/caddy/Caddyfile
