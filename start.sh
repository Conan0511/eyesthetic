#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# Install Real-ESRGAN AI engine if missing
if [ ! -x "$ROOT_DIR/backend/bin/realesrgan/realesrgan-ncnn-vulkan" ]; then
  echo "Real-ESRGAN Vulkan binary not found — running installer..."
  bash "$ROOT_DIR/backend/install_ai.sh" || echo "Continuing with FFmpeg + OpenCV engine."
fi

LAN_IP="$(python3 -c 'import socket; s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM); s.connect(("8.8.8.8",80)); print(s.getsockname()[0]); s.close()' 2>/dev/null || echo 'localhost')"

echo "=================================================="
echo "  Eyesthetic — AI Photo & Video Enhancement Studio"
echo "=================================================="
echo "  Linux Browser : http://localhost:5173"
echo "  iPhone Safari : http://${LAN_IP}:5173"
echo "  Backend API   : http://127.0.0.1:8000"
echo "=================================================="

cleanup() {
  echo ""
  echo "Shutting down Eyesthetic..."
  kill "${BACKEND_PID:-}" "${FRONTEND_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

"$ROOT_DIR/backend/.venv/bin/uvicorn" app.main:app \
  --app-dir "$ROOT_DIR/backend" \
  --host 0.0.0.0 \
  --port 8000 &
BACKEND_PID=$!

(cd "$ROOT_DIR/frontend" && npm run dev) &
FRONTEND_PID=$!

wait
