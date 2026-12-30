#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="$SCRIPT_DIR/bin/realesrgan"

if [ -x "$TARGET_DIR/realesrgan-ncnn-vulkan" ]; then
  echo "Real-ESRGAN Vulkan binary is already installed at $TARGET_DIR"
  exit 0
fi

mkdir -p "$TARGET_DIR"
TMP_ZIP="/tmp/realesrgan-ncnn-vulkan.zip"
echo "Downloading Real-ESRGAN Vulkan AI engine (v0.2.5.0)..."
curl -L --fail --retry 3 -o "$TMP_ZIP" \
  "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-ubuntu.zip"
unzip -o "$TMP_ZIP" -d "$TARGET_DIR"
chmod +x "$TARGET_DIR/realesrgan-ncnn-vulkan"
rm -f "$TMP_ZIP"
echo "Installed Real-ESRGAN Vulkan AI engine successfully!"
