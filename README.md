# Eyesthetic — AI Photo & Video Enhancement Studio

A Wink-inspired, mobile-friendly Web App for **Photo & Video Quality Restoration** that runs locally on Linux (with GPU-accelerated AI via Vulkan) and works seamlessly on **iPhone Safari** over Wi-Fi (including *"Add to Home Screen"* PWA mode).

## What It Does
- **6 Wink-Inspired Restoration Modes**
  - **AI Ultra HD**: Reconstructs blurry textures & upscales photos (2× / 4×) and videos (1080p / 2K / 4K).
  - **Portrait Clarity**: Detects faces to apply skin-preserving polish, subtle virtual fill-light, and crisp eye detail.
  - **Night View**: Cleans low-light sensor grain and lifts dark shadows without washing out black skies or blowing out lights.
  - **Old Restore**: Removes vintage color casts, stretches faded dynamic range, cleans compression blocks, and upscales.
  - **Pro Denoise**: Edge-preserving Non-Local Means (photo) and temporal 3D denoising (video).
  - **Vivid Color**: Filmic S-curve contrast and skin-safe perceptual vibrance.
- **Real Local AI + Pro Media Engine ($0 Free & Private)**
  - **Photos**: GPU-accelerated **Real-ESRGAN (`realesrgan-ncnn-vulkan`)** neural super-resolution + OpenCV LAB/CLAHE/Face/Night/Color pipeline + **0–100% Strength Blend** slider.
  - **Videos**: **FFmpeg 8.0** pro restoration filtergraph (`deblock` + `hqdn3d` temporal denoise + Lanczos upscale + **AMD FidelityFX CAS** contrast-adaptive sharpening + mode tone curves), optional **60fps motion interpolation**, and optional **Real-ESRGAN Neural GPU** mode for short clips (≤ 15s).
  - **Optional Turbo Cloud GPU**: Plug in a Replicate API key in Settings whenever you want cloud GFPGAN / 4K video restoration.
- **Interactive Before / After Comparison**
  - Draggable split-screen slider + **"Hold: Original"** button for **both photos and synchronized dual-video playback**.

## Quick Start

```bash
# 1. Backend setup
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
bash backend/install_ai.sh

# 2. Frontend setup
cd frontend && npm install && cd ..

# 3. Launch Eyesthetic (starts both backend & web studio)
chmod +x start.sh
./start.sh
```

- **Linux Browser:** `http://localhost:5173`
- **iPhone 11 Safari:** Open the LAN URL printed in your terminal (e.g., `http://192.168.x.x:5173`) on the same Wi-Fi, then tap **Share → Add to Home Screen**.
