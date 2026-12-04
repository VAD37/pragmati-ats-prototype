# Deployer image: docker CLI (compose + buildx) with git and ssh baked in, running as uid 1000 (vad on the Pi).
# Built on the node by `docker compose ... up -d --build deployer` (see docs/deploy.md).
FROM docker:29.10.1-cli
RUN apk add --no-cache git openssh-client \
 && adduser -D -u 1000 -h /home/deploy deploy
USER 1000
ENV HOME=/home/deploy
