from __future__ import annotations

import base64
import mimetypes
import time
from pathlib import Path
from typing import Any, Callable, Dict, Optional

import httpx
from PIL import Image

from .engine_video import probe_video

ProgressCallback = Callable[[int, str], None]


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
    Optional Turbo Cloud AI adapter using Replicate's official model prediction API.
    - Photo: nightmareai/real-esrgan (supports face_enhance=True for Portrait/AI UHD!)
    - Video: lucataco/real-esrgan-video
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
    scale = int(settings.get("scale", 2))

    if media_type == "photo":
        endpoint = "https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions"
        payload = {
            "input": {
                "image": data_uri,
                "scale": max(2, min(4, scale)),
                "face_enhance": mode in ("auto", "portrait", "ai_uhd", "old_restore"),
            }
        }
        model_label = "Replicate Cloud GPU (Real-ESRGAN + GFPGAN Face Enhance)"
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
