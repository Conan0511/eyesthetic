from __future__ import annotations

import json
import shutil
import socket
import subprocess
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except Exception:
    pass

from .engine_cloud import enhance_with_colab_gpu, enhance_with_replicate
from .engine_colab_gpu import enhance_photo_cuda, get_cuda_gpu_name, has_cuda_gpu
from .engine_dped import has_dped
from .engine_photo import enhance_photo, has_realesrgan
from .engine_video import enhance_video, probe_video
from .jobs import OUTPUTS_DIR, UPLOADS_DIR, job_store

app = FastAPI(title="Eyesthetic AI Enhancer API", version="1.0.0")

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/media/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")
app.mount("/media/outputs", StaticFiles(directory=str(OUTPUTS_DIR)), name="outputs")

PHOTO_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".tif", ".heic", ".heif"}
VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v", ".3gp"}


def _get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"


def _detect_gpu_name() -> str:
    cuda_name = get_cuda_gpu_name()
    if cuda_name:
        return f"{cuda_name} (CUDA Neural HD)"
    try:
        out = subprocess.check_output(["vulkaninfo", "--summary"], stderr=subprocess.DEVNULL, text=True, timeout=4)
        for line in out.splitlines():
            if "deviceName" in line and "llvmpipe" not in line:
                return line.split("=", 1)[1].strip()
    except Exception:
        pass
    return "CPU Mode"


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"ok": True, "app": "Eyesthetic"}


def _read_public_url() -> Optional[str]:
    pub_file = Path(__file__).resolve().parent.parent / ".public_url"
    if pub_file.exists():
        val = pub_file.read_text(encoding="utf-8").strip()
        if val.startswith("http"):
            return val
    return None


@app.get("/api/capabilities")
def capabilities() -> Dict[str, Any]:
    lan_ip = _get_lan_ip()
    return {
        "app_name": "Eyesthetic",
        "realesrgan_available": has_realesrgan(),
        "dped_available": has_dped(),
        "ffmpeg_available": shutil.which("ffmpeg") is not None,
        "gpu_name": _detect_gpu_name(),
        "lan_ip": lan_ip,
        "lan_url": f"http://{lan_ip}:8005",
        "public_url": _read_public_url(),
        "supported_photo_formats": sorted(PHOTO_EXTS),
        "supported_video_formats": sorted(VIDEO_EXTS),
        "modes": [
            {
                "id": "auto",
                "name": "Auto Magic",
                "badge": "1-Click",
                "short": "AI automatically enhances clarity, grain & DPED depth with original colors",
                "supports": ["photo", "video"],
            },
            {
                "id": "dped",
                "name": "DSLR AI (DPED)",
                "badge": "Canon 70D",
                "short": "Official DPED neural network transforming phone shots into DSLR quality",
                "supports": ["photo"],
            },
            {
                "id": "ai_uhd",
                "name": "AI Ultra HD",
                "badge": "Flagship",
                "short": "Upscale blurry media & reconstruct crisp textures",
                "supports": ["photo", "video"],
            },
            {
                "id": "portrait",
                "name": "Portrait Clarity",
                "badge": "Face AI",
                "short": "Natural skin polish, virtual fill-light & eye sharpness",
                "supports": ["photo", "video"],
            },
            {
                "id": "night",
                "name": "Night View",
                "badge": "Low Light",
                "short": "Rescue dark footage, lift shadows & scrub heavy grain",
                "supports": ["photo", "video"],
            },
            {
                "id": "old_restore",
                "name": "Old Restore",
                "badge": "Revive",
                "short": "Fix faded vintage colors, yellowing & compression blocks",
                "supports": ["photo", "video"],
            },
            {
                "id": "denoise",
                "name": "Pro Denoise",
                "badge": "Clean",
                "short": "Scrub ISO static and compression noise without smearing",
                "supports": ["photo", "video"],
            },
            {
                "id": "color",
                "name": "Vivid Color",
                "badge": "HDR Pop",
                "short": "Filmic contrast curve & skin-safe perceptual vibrance",
                "supports": ["photo", "video"],
            },
        ],
    }


def _process_job(
    job_id: str,
    input_path: Path,
    output_path: Path,
    media_type: str,
    settings: Dict[str, Any],
    replicate_token: Optional[str],
    colab_gpu_url: Optional[str] = None,
) -> None:
    started = time.time()
    job_store.update(job_id, status="processing", progress=2, stage="Starting enhancement engine")

    def on_progress(pct: int, stage: str) -> None:
        job_store.update(job_id, progress=max(0, min(100, pct)), stage=stage)

    try:
        has_colab = bool(colab_gpu_url and colab_gpu_url.strip())
        has_rep = bool(replicate_token and replicate_token.strip())

        if has_colab and media_type == "photo":
            out_meta = enhance_with_colab_gpu(
                input_path=input_path,
                output_path=output_path,
                media_type=media_type,
                settings=settings,
                colab_url=colab_gpu_url or "",
                on_progress=on_progress,
            )
        elif has_rep and bool(settings.get("use_cloud_ai", True)):
            out_meta = enhance_with_replicate(
                input_path=input_path,
                output_path=output_path,
                media_type=media_type,
                settings=settings,
                api_token=replicate_token or "",
                on_progress=on_progress,
            )
        elif media_type == "photo":
            if has_cuda_gpu():
                out_meta = enhance_photo_cuda(input_path, output_path, settings, on_progress=on_progress)
            else:
                out_meta = enhance_photo(input_path, output_path, settings, on_progress=on_progress)
        else:
            out_meta = enhance_video(input_path, output_path, settings, on_progress=on_progress)

        elapsed = round(time.time() - started, 2)
        job_store.update(
            job_id,
            status="completed",
            progress=100,
            stage="Completed",
            output_url=f"/media/outputs/{output_path.name}",
            output_meta=out_meta,
            engine_used=out_meta.get("engine_used"),
            completed_at=time.time(),
            duration_sec=elapsed,
        )
    except Exception as exc:
        job_store.update(
            job_id,
            status="failed",
            stage="Failed",
            error=str(exc),
            completed_at=time.time(),
            duration_sec=round(time.time() - started, 2),
        )


@app.post("/api/enhance")
async def create_enhance_job(
    file: UploadFile = File(...),
    settings_json: str = Form("{}"),
    replicate_token: Optional[str] = Form(None),
    colab_gpu_url: Optional[str] = Form(None),
) -> Dict[str, Any]:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename")

    ext = Path(file.filename).suffix.lower()
    if ext in PHOTO_EXTS:
        media_type = "photo"
    elif ext in VIDEO_EXTS:
        media_type = "video"
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Supported photos: {sorted(PHOTO_EXTS)}, videos: {sorted(VIDEO_EXTS)}",
        )

    try:
        settings = json.loads(settings_json) if settings_json else {}
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid settings_json")

    uid = uuid.uuid4().hex[:10]
    safe_in_name = f"{uid}_in{ext}"
    input_path = UPLOADS_DIR / safe_in_name

    with input_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    # Probe original media metadata (and convert HEIC/HEIF -> browser-viewable JPEG so Before/After renders on all browsers!)
    if media_type == "photo":
        try:
            with Image.open(input_path) as im:
                im = ImageOps.exif_transpose(im)
                w, h = im.size
                if ext in (".heic", ".heif"):
                    jpg_name = f"{uid}_in.jpg"
                    jpg_path = UPLOADS_DIR / jpg_name
                    im.convert("RGB").save(jpg_path, format="JPEG", quality=96, subsampling=0)
                    input_path.unlink(missing_ok=True)
                    input_path = jpg_path
                    safe_in_name = jpg_name
            input_meta = {"width": w, "height": h, "file_size": input_path.stat().st_size}
        except Exception as exc:
            input_path.unlink(missing_ok=True)
            raise HTTPException(status_code=400, detail=f"Could not read image: {exc}")
        out_ext = ".png" if ext in (".png", ".bmp", ".tiff", ".tif") else ".jpg"
    else:
        input_meta = probe_video(input_path)
        if input_meta.get("width", 0) == 0:
            input_path.unlink(missing_ok=True)
            raise HTTPException(status_code=400, detail="Could not read video stream")
        out_ext = ".mp4"

    output_name = f"{uid}_enhanced{out_ext}"
    output_path = OUTPUTS_DIR / output_name

    job = job_store.create(
        media_type=media_type,
        original_filename=file.filename,
        input_rel_path=safe_in_name,
        settings=settings,
        input_meta=input_meta,
    )

    worker = threading.Thread(
        target=_process_job,
        args=(job["id"], input_path, output_path, media_type, settings, replicate_token, colab_gpu_url),
        daemon=True,
    )
    worker.start()

    return job


@app.get("/gpu/health")
def gpu_health() -> Dict[str, Any]:
    return {"ok": True, "cuda": has_cuda_gpu(), "gpu": _detect_gpu_name()}


@app.post("/gpu/enhance")
async def gpu_enhance_sync(
    file: UploadFile = File(...),
    settings_json: str = Form("{}"),
) -> FileResponse:
    """Synchronous remote GPU endpoint used when Google Colab acts as a Free GPU worker."""
    ext = Path(file.filename or "photo.jpg").suffix.lower() or ".jpg"
    try:
        settings = json.loads(settings_json) if settings_json else {}
    except Exception:
        settings = {}

    uid = uuid.uuid4().hex[:10]
    in_path = UPLOADS_DIR / f"gpu_{uid}_in{ext}"
    with in_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    out_ext = ".png" if ext in (".png", ".bmp", ".tiff", ".tif") else ".jpg"
    out_path = OUTPUTS_DIR / f"gpu_{uid}_out{out_ext}"
    try:
        if has_cuda_gpu():
            meta = enhance_photo_cuda(in_path, out_path, settings)
        else:
            meta = enhance_photo(in_path, out_path, settings)
    finally:
        in_path.unlink(missing_ok=True)

    return FileResponse(
        str(out_path),
        media_type="image/png" if out_ext == ".png" else "image/jpeg",
        headers={"X-Eyesthetic-Engine": str(meta.get("engine_used", "Eyesthetic GPU"))},
    )


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> Dict[str, Any]:
    job = job_store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@app.get("/api/jobs")
def list_jobs(limit: int = 30) -> Dict[str, Any]:
    return {"jobs": job_store.list_recent(limit=limit)}


@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: str) -> Dict[str, Any]:
    ok = job_store.delete(job_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"deleted": True, "id": job_id}


# Serve built production web bundle directly from FastAPI (fast 3-file load on iPhone Safari!)
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="web-assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str) -> Any:
    if full_path.startswith(("api/", "media/", "gpu/")):
        raise HTTPException(status_code=404, detail="Not found")
    if FRONTEND_DIST.exists():
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and candidate.is_file() and FRONTEND_DIST.resolve() in candidate.parents:
            return FileResponse(str(candidate))
        index_html = FRONTEND_DIST / "index.html"
        if index_html.exists():
            return FileResponse(
                str(index_html),
                headers={
                    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
                    "Pragma": "no-cache",
                },
            )
    raise HTTPException(status_code=404, detail="Frontend bundle not built yet")
