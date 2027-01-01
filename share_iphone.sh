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

if [ ! -x "$ROOT_DIR/backend/bin/cloudflared" ]; then
  echo "Installing Cloudflare Tunnel (fast, unthrottled HTTPS for iPhone)..."
  mkdir -p "$ROOT_DIR/backend/bin"
  TMP_CF="$(mktemp -d)"
  DEB_PATH="$(curl -fsSL --max-time 10 "https://pkg.cloudflare.com/cloudflared/dists/noble/main/binary-amd64/Packages" 2>/dev/null | awk '/^Filename: /{f=$2} END{print f}')"
  if [ -n "$DEB_PATH" ] && curl -fsSL "https://pkg.cloudflare.com/cloudflared/${DEB_PATH}" -o "$TMP_CF/cf.deb" 2>/dev/null; then
    dpkg-deb -x "$TMP_CF/cf.deb" "$TMP_CF/root" 2>/dev/null || true
    if [ -f "$TMP_CF/root/usr/bin/cloudflared" ]; then
      cp "$TMP_CF/root/usr/bin/cloudflared" "$ROOT_DIR/backend/bin/cloudflared"
      chmod +x "$ROOT_DIR/backend/bin/cloudflared"
    fi
  fi
  rm -rf "$TMP_CF"
fi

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
  # Fallback instant SSH HTTPS tunnel via Pinggy (unthrottled)
  ssh -T -o StrictHostKeyChecking=no \
      -o ServerAliveInterval=30 \
      -o ExitOnForwardFailure=yes \
      -p 443 -R "0:127.0.0.1:${TARGET_PORT}" \
      a.pinggy.io 2>&1 | while IFS= read -r line; do
    echo "$line"
    if [[ "$line" =~ (https://[a-zA-Z0-9.-]+\.(free\.pinggy\.net|pinggy\.link|pinggy-free\.link)) ]]; then
      echo "${BASH_REMATCH[1]}" > "$PUB_FILE"
      echo ""
      echo "========================================================"
      echo "  IPHONE HTTPS LINK: ${BASH_REMATCH[1]}"
      echo "========================================================"
    fi
  done
fi
