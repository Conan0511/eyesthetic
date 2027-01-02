from __future__ import annotations

import base64
import json
import mimetypes
import time
from pathlib import Path
from typing import Any, Callable, Dict, Optional

import httpx
from PIL import Image

from .engine_photo import _load_bgr_oriented, _preserve_original_colors, _save_bgr
from .engine_video import probe_video

ProgressCallback = Callable[[int, str], None]


def enhance_with_colab_gpu(
    *,
    input_path: Path,
    output_path: Path,
    media_type: str,
    settings: Dict[str, Any],
    colab_url: str,
    on_progress: Optional[ProgressCallback] = None,
) -> Dict[str, Any]:
    """
    Forward media to the user's running Free Google Colab NVIDIA T4 GPU server!
    Zero API cost — runs 4x-UltraSharp / RealESRGAN_x4plus + GFPGAN v1.4 in FP16 CUDA.
    """
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    base = colab_url.strip().rstrip("/")
    if not base.startswith(("http://", "https://")):
        base = "https://" + base

    report(12, "Sending photo to Free Colab NVIDIA GPU")
    mime, _ = mimetypes.guess_type(str(input_path))
    mime = mime or ("video/mp4" if media_type == "video" else "image/jpeg")

    with httpx.Client(timeout=240.0, follow_redirects=True) as client:
        with input_path.open("rb") as f:
            files = {"file": (input_path.name, f, mime)}
            data = {"settings_json": json.dumps(settings)}
            report(28, "Running Neural HD on Colab T4 GPU...")
            resp = client.post(f"{base}/gpu/enhance", files=files, data=data)

        if resp.status_code >= 400:
            raise RuntimeError(
                f"Colab GPU server error ({resp.status_code}). Make sure your Colab notebook is running! Detail: {resp.text[:220]}"
            )

        report(92, "Downloading Neural HD result from Colab GPU")
        output_path.write_bytes(resp.content)
        engine_label = resp.headers.get("X-Eyesthetic-Engine", "Google Colab Free NVIDIA T4 GPU (4x-UltraSharp + GFPGAN)")

    report(100, "Done")
    if media_type == "photo":
        with Image.open(output_path) as im:
            w, h = im.size
        return {
            "width": w,
            "height": h,
            "file_size": output_path.stat().st_size,
            "ai_accelerated": True,
            "engine_used": engine_label,
        }
    out_meta = probe_video(output_path)
    out_meta["ai_accelerated"] = True
    out_meta["engine_used"] = engine_label
    return out_meta


def enhance_with_replicate(
    *,
    input_path: Path,
    output_path: Path,
    media_type: str,
    settings: Dict[str, Any],
    api_token: str,
    on_progress: Optional[ProgressCallback] = None,
) -> Dict[str, Any]:
    """
    Best-of-the-Best Cloud GPU adapter using Replicate's official model prediction API:
    - Photo (Default): topazlabs/image-upscale (Industry #1 real-photo HD enhancer!)
    - Photo (Budget):  nightmareai/real-esrgan (Real-ESRGAN + GFPGAN Face Enhance)
    - Video:           lucataco/real-esrgan-video
    """
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    mime, _ = mimetypes.guess_type(str(input_path))
    if not mime:
        mime = "video/mp4" if media_type == "video" else "image/png"

    report(10, "Uploading media to Replicate Cloud GPU")
    raw_b64 = base64.b64encode(input_path.read_bytes()).decode("ascii")
    data_uri = f"data:{mime};base64,{raw_b64}"

    mode = str(settings.get("mode", "auto"))
    cloud_model = str(settings.get("cloud_model", "topaz"))
    scale = int(settings.get("scale") or 2)

    if media_type == "photo":
        if cloud_model == "topaz":
            endpoint = "https://api.replicate.com/v1/models/topazlabs/image-upscale/predictions"
            upscale_factor = "None" if scale <= 1 else ("4x" if scale >= 4 else "2x")
            enhance_model = "Low Resolution V2" if mode == "old_restore" else "Standard V2"
            payload = {
                "input": {
                    "image": data_uri,
                    "enhance_model": enhance_model,
                    "upscale_factor": upscale_factor,
                    "face_enhancement": mode in ("auto", "portrait", "ai_uhd", "old_restore"),
                    "face_enhancement_strength": 0.8,
                }
            }
            model_label = f"Topaz Image Upscale Cloud GPU ({enhance_model})"
        else:
            endpoint = "https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions"
            payload = {
                "input": {
                    "image": data_uri,
                    "scale": max(2, min(4, scale)),
                    "face_enhance": mode in ("auto", "portrait", "ai_uhd", "old_restore"),
                }
            }
            model_label = "Replicate Cloud GPU (Real-ESRGAN + GFPGAN Face AI)"
    else:
        endpoint = "https://api.replicate.com/v1/models/lucataco/real-esrgan-video/predictions"
        payload = {
            "input": {
                "video_path": data_uri,
                "resolution": "4K" if settings.get("resolution") == "4k" else "FHD",
                "model": "realesr-general-x4v3",
            }
        }
        model_label = "Replicate Cloud GPU (Real-ESRGAN Video)"

    headers = {
        "Authorization": f"Bearer {api_token.strip()}",
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=120.0) as client:
        resp = client.post(endpoint, headers=headers, json=payload)
        if resp.status_code >= 400:
            raise RuntimeError(f"Replicate API error ({resp.status_code}): {resp.text[:300]}")
        pred = resp.json()
        poll_url = pred["urls"]["get"]

        report(25, "Queued on Replicate Cloud GPU")
        pct = 28
        while True:
            time.sleep(2.0)
            p_resp = client.get(poll_url, headers=headers)
            p_resp.raise_for_status()
            data = p_resp.json()
            status = data.get("status")
            if status == "succeeded":
                out_url = data.get("output")
                if isinstance(out_url, list):
                    out_url = out_url[0]
                if not out_url:
                    raise RuntimeError("Replicate returned empty output")
                report(90, "Downloading enhanced result from Cloud GPU")
                dl = client.get(out_url, timeout=180.0)
                dl.raise_for_status()
                output_path.write_bytes(dl.content)
                # Lock exact original colors (details & grain only!) unless Vivid/Old Photo requested
                if media_type == "photo" and mode not in ("color", "old_restore"):
                    try:
                        orig_bgr, alpha = _load_bgr_oriented(input_path)
                        enh_bgr, _ = _load_bgr_oriented(output_path)
                        locked = _preserve_original_colors(
                            enh_bgr, orig_bgr, clean_chroma_noise=True, lock_exposure=(mode != "night")
                        )
                        _save_bgr(output_path, locked, alpha=alpha, ext=output_path.suffix)
                    except Exception:
                        pass
                break
            if status in ("failed", "canceled"):
                raise RuntimeError(f"Cloud AI job {status}: {data.get('error')}")
            pct = min(85, pct + 5)
            report(pct, f"Processing on Cloud GPU ({status})")

    report(100, "Done")
    if media_type == "photo":
        with Image.open(output_path) as im:
            w, h = im.size
        return {
            "width": w,
            "height": h,
            "file_size": output_path.stat().st_size,
            "ai_accelerated": True,
            "engine_used": model_label,
        }
    out_meta = probe_video(output_path)
    out_meta["ai_accelerated"] = True
    out_meta["engine_used"] = model_label
    return out_meta
