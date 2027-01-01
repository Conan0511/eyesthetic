#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PUB_FILE="$ROOT_DIR/backend/.public_url"
# Tunnel the gzipped production bundle on FastAPI (port 8005) — loads 50x faster on iPhone Safari than Vite dev!
TARGET_PORT="${API_PORT:-8005}"

cleanup() {
  rm -f "$PUB_FILE"
}
trap cleanup EXIT INT TERM

echo "Starting instant HTTPS tunnel for Eyesthetic (production port ${TARGET_PORT})..."

if [ -x "$ROOT_DIR/backend/bin/cloudflared" ]; then
  "$ROOT_DIR/backend/bin/cloudflared" tunnel --no-autoupdate --url "http://127.0.0.1:${TARGET_PORT}" 2>&1 | while IFS= read -r line; do
    echo "$line"
    if [[ "$line" =~ (https://[a-zA-Z0-9.-]+\.trycloudflare\.com) ]]; then
      echo "${BASH_REMATCH[1]}" > "$PUB_FILE"
      echo ""
      echo "========================================================"
      echo "  IPHONE HTTPS LINK: ${BASH_REMATCH[1]}"
      echo "========================================================"
    fi
  done
else
  # Instant zero-download SSH HTTPS tunnel via localhost.run (JSON output flushes immediately without a TTY)
  ssh -T -o StrictHostKeyChecking=no \
      -o ServerAliveInterval=30 \
      -o ExitOnForwardFailure=yes \
      -R "80:127.0.0.1:${TARGET_PORT}" \
      nokey@localhost.run -- --output json 2>&1 | while IFS= read -r line; do
    echo "$line"
    if [[ "$line" =~ \"address\":\"([a-zA-Z0-9.-]+)\" ]]; then
      URL="https://${BASH_REMATCH[1]}"
      echo "$URL" > "$PUB_FILE"
      echo ""
      echo "========================================================"
      echo "  IPHONE HTTPS LINK: $URL"
      echo "========================================================"
    elif [[ "$line" =~ (https://[a-zA-Z0-9.-]+\.lhr\.life) ]]; then
      echo "${BASH_REMATCH[1]}" > "$PUB_FILE"
      echo ""
      echo "========================================================"
      echo "  IPHONE HTTPS LINK: ${BASH_REMATCH[1]}"
      echo "========================================================"
    fi
  done
fi
