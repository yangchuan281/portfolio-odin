#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# One-command deploy: sync this folder to the server, rebuild, restart.
#
#   SERVER_HOST=1.2.3.4 ./deploy.sh
#
# Everything is overridable from the environment:
#   SERVER_HOST   public IP or DNS name (required)
#   SERVER_USER   ssh user                (default: root)
#   SSH_PORT      ssh port                (default: 22)
#   REMOTE_DIR    target directory        (default: /opt/odin-portfolio)
#   SSH_BIN       ssh binary              (default: ssh; Git Bash on Windows
#                 should use /c/Windows/System32/OpenSSH/ssh.exe — the Git
#                 Bash one fails with "Host key verification failed")
#   KEY           identity file           (default: empty = ssh default keys)
# ─────────────────────────────────────────────────────────────
set -euo pipefail
cd "$(dirname "$0")"
export MSYS2_ARG_CONV_EXCL='*'

SERVER_HOST="${SERVER_HOST:-}"
SERVER_USER="${SERVER_USER:-root}"
SSH_PORT="${SSH_PORT:-22}"
REMOTE_DIR="${REMOTE_DIR:-/opt/odin-portfolio}"
SSH_BIN="${SSH_BIN:-ssh}"
KEY="${KEY:-}"

if [ -z "$SERVER_HOST" ]; then
  echo "usage: SERVER_HOST=<ip-or-domain> [SERVER_USER=root] [SSH_PORT=22] [REMOTE_DIR=/opt/odin-portfolio] ./deploy.sh" >&2
  exit 1
fi

TARGET="${SERVER_USER}@${SERVER_HOST}"
SSH_OPTS=(-p "$SSH_PORT" -o ConnectTimeout=10 -o ClearAllForwardings=yes)
if [[ "$SSH_BIN" == *.exe && -n "$KEY" ]] && command -v cygpath >/dev/null; then KEY=$(cygpath -m "$KEY"); fi
[ -n "$KEY" ] && SSH_OPTS+=(-i "$KEY" -o IdentitiesOnly=yes)


# 0. pre-flight — a placeholder canonical is a silent own goal.
if grep -q 'YOUR-DOMAIN' index.html projects.html projects/*.html sitemap.xml robots.txt 2>/dev/null; then
  echo "✗ metadata still points at YOUR-DOMAIN" >&2
  echo "  run: ./set-domain.sh ${SERVER_HOST}   (or ALLOW_PLACEHOLDER=1 to publish anyway)" >&2
  [ "${ALLOW_PLACEHOLDER:-0}" = "1" ] || exit 1
fi

echo "→ target   ${TARGET}:${REMOTE_DIR}"

remote() { "$SSH_BIN" -o BatchMode=yes "${SSH_OPTS[@]}" "$TARGET" "$@"; }
stage=$(remote "mkdir -p '$REMOTE_DIR/.releases' && mktemp -d '$REMOTE_DIR/.releases/stage.XXXXXXXX'")
[[ $stage =~ ^/[-a-zA-Z0-9_./]+/stage\.[a-zA-Z0-9]+$ ]] || exit 1
revision=$(git rev-parse --short HEAD)
tar czf - index.html projects.html projects about demo lab status assets robots.txt sitemap.xml nginx.conf Dockerfile docker-compose.yml deploy/rollout.sh |
  remote "cd '$stage' && tar xzf -"
remote "cd '$stage' && flock '$REMOTE_DIR/.deploy.lock' bash deploy/rollout.sh '$REMOTE_DIR' '$revision' '${DOMAIN:-}'"
