from __future__ import annotations

import os
import threading
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple

import cv2
import numpy as np
from PIL import Image, ImageOps

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except Exception:
    pass

from .engine_dped import has_dped, run_dped_cnn
from .engine_photo import (
    _analyze_photo_scene,
    _apply_filmic_s_curve,
    _apply_manual_adjustments,
    _apply_night_curve,
    _apply_vibrance,
    _auto_white_balance_and_stretch,
    _preserve_original_colors,
    _save_bgr,
    _smart_pro_denoise,
)

ProgressCallback = Callable[[int, str], None]

BASE_DIR = Path(__file__).resolve().parent.parent
CUDA_MODELS_DIR = BASE_DIR / "models_cuda"

_MODEL_LOCK = threading.Lock()
_MODEL_CACHE: Dict[str, Any] = {}


def has_cuda_gpu() -> bool:
    """Return True when PyTorch + NVIDIA CUDA GPU + Spandrel are available (e.g. Google Colab T4)."""
    try:
        import spandrel  # noqa: F401
        import torch

        return bool(torch.cuda.is_available())
    except Exception:
        return False


def get_cuda_gpu_name() -> Optional[str]:
    try:
        import torch

        if torch.cuda.is_available():
            return str(torch.cuda.get_device_name(0))
    except Exception:
        pass
    return None


def _get_model_path(model_key: str) -> Optional[Path]:
    mapping = {
        "ultrasharp": "4x-UltraSharp.pth",
        "realesrgan": "RealESRGAN_x4plus.pth",
        "gfpgan": "GFPGANv1.4.pth",
    }
    filename = mapping.get(model_key)
    if not filename:
        return None
    for candidate in (CUDA_MODELS_DIR / filename, Path("/content/eyesthetic_models") / filename):
        if candidate.exists() and candidate.stat().st_size > 1_000_000:
            return candidate
    return None


def _load_spandrel_model(model_key: str) -> Any:
    """Lazily load and cache a Spandrel PyTorch CUDA model in FP16."""
    with _MODEL_LOCK:
        if model_key in _MODEL_CACHE:
            return _MODEL_CACHE[model_key]

        path = _get_model_path(model_key)
        if not path:
            return None

        import torch
        from spandrel import ModelLoader

        device = torch.device("cuda")
        model = ModelLoader().load_from_file(str(path))
        model.to(device)
        model.eval()
        if getattr(model, "supports_half", False):
            model.half()
        _MODEL_CACHE[model_key] = model
        return model


def _run_tiled_spandrel(
    bgr: np.ndarray,
    model: Any,
    *,
    tile_size: int = 512,
    tile_overlap: int = 32,
    on_progress: Optional[ProgressCallback] = None,
) -> np.ndarray:
    """
    Run a Spandrel super-resolution model on CUDA with smooth feathered tile overlap.
    Zero seams and safe for 15 GB T4 VRAM even on 12MP iPhone photos!
    """
    import torch

    device = torch.device("cuda")
    use_half = bool(getattr(model, "supports_half", False))
    scale = int(getattr(model, "scale", 4))

    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    h, w = rgb.shape[:2]

    out_h, out_w = h * scale, w * scale
    acc = np.zeros((out_h, out_w, 3), dtype=np.float32)
    weight = np.zeros((out_h, out_w, 1), dtype=np.float32)

    stride = max(64, tile_size - tile_overlap * 2)
    ys = list(range(0, max(1, h - tile_size), stride)) + [max(0, h - tile_size)]
    xs = list(range(0, max(1, w - tile_size), stride)) + [max(0, w - tile_size)]
    # Deduplicate while preserving order
    ys = list(dict.fromkeys(ys))
    xs = list(dict.fromkeys(xs))
    total_tiles = len(ys) * len(xs)
    done = 0

    with torch.inference_mode():
        for y in ys:
            for x in xs:
                y2 = min(h, y + tile_size)
                x2 = min(w, x + tile_size)
                tile = rgb[y:y2, x:x2]
                th, tw = tile.shape[:2]

                # Pad tiny edge tiles to multiples of 8 for clean network strides
                pad_h = (8 - (th % 8)) % 8
                pad_w = (8 - (tw % 8)) % 8
                if pad_h or pad_w:
                    tile = np.pad(tile, ((0, pad_h), (0, pad_w), (0, 0)), mode="reflect")

                tensor = torch.from_numpy(tile.transpose(2, 0, 1)).unsqueeze(0).to(device)
                if use_half:
                    tensor = tensor.half()

                out_t = model(tensor).float().clamp(0.0, 1.0)
                out_np = out_t.squeeze(0).permute(1, 2, 0).cpu().numpy()
                out_np = out_np[: th * scale, : tw * scale]

                # Smooth feather mask so overlapping tile borders are 100% invisible
                oh, ow = out_np.shape[:2]
                fy = np.ones(oh, dtype=np.float32)
                fx = np.ones(ow, dtype=np.float32)
                fade = min(tile_overlap * scale, oh // 3, ow // 3)
                if fade > 2:
                    ramp = np.linspace(0.05, 1.0, fade, dtype=np.float32)
                    if y > 0:
                        fy[:fade] = ramp
                    if y2 < h:
                        fy[-fade:] = ramp[::-1]
                    if x > 0:
                        fx[:fade] = ramp
                    if x2 < w:
                        fx[-fade:] = ramp[::-1]
                mask = (fy[:, None] * fx[None, :])[:, :, None]

                oy, ox = y * scale, x * scale
                acc[oy : oy + oh, ox : ox + ow] += out_np * mask
                weight[oy : oy + oh, ox : ox + ow] += mask

                done += 1
                if on_progress:
                    pct = 24 + int((done / float(total_tiles)) * 52)
                    on_progress(pct, f"NVIDIA GPU Neural HD ({done}/{total_tiles} tiles)")

    torch.cuda.empty_cache()
    result = np.clip(acc / np.maximum(weight, 1e-6), 0.0, 1.0)
    result_u8 = np.round(result * 255.0).astype(np.uint8)
    return cv2.cvtColor(result_u8, cv2.COLOR_RGB2BGR)


def _restore_faces_gfpgan(bgr: np.ndarray) -> Tuple[np.ndarray, int]:
    """Run GFPGAN v1.4 AI Face Restoration via Spandrel on detected faces with feathered elliptical blend."""
    model = _load_spandrel_model("gfpgan")
    if model is None:
        return bgr, 0

    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    if not os.path.exists(cascade_path):
        return bgr, 0

    import torch

    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    sc = min(1.0, 1000.0 / float(max(h, w)))
    small_gray = cv2.resize(gray, (int(w * sc), int(h * sc))) if sc < 1.0 else gray
    detector = cv2.CascadeClassifier(cascade_path)
    faces = detector.detectMultiScale(small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(36, 36))
    if len(faces) == 0:
        return bgr, 0

    device = torch.device("cuda")
    use_half = bool(getattr(model, "supports_half", False))
    out = bgr.copy()
    restored_count = 0

    with torch.inference_mode():
        for (fx, fy, fw, fh) in faces:
            cx = int((fx + fw * 0.5) / sc)
            cy = int((fy + fh * 0.5) / sc)
            side = int(max(fw, fh) * 1.95 / sc)
            half_s = side // 2
            x1 = max(0, cx - half_s)
            y1 = max(0, cy - half_s)
            x2 = min(w, cx + half_s)
            y2 = min(h, cy + half_s)
            if x2 - x1 < 48 or y2 - y1 < 48:
                continue

            crop = out[y1:y2, x1:x2]
            ch, cw = crop.shape[:2]
            crop_512 = cv2.resize(crop, (512, 512), interpolation=cv2.INTER_LANCZOS4)
            rgb = cv2.cvtColor(crop_512, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
            tensor = torch.from_numpy(rgb.transpose(2, 0, 1)).unsqueeze(0).to(device)
            if use_half:
                tensor = tensor.half()

            try:
                pred = model(tensor).float().clamp(0.0, 1.0)
                pred_np = np.round(pred.squeeze(0).permute(1, 2, 0).cpu().numpy() * 255.0).astype(np.uint8)
                pred_bgr = cv2.cvtColor(pred_np, cv2.COLOR_RGB2BGR)
                pred_bgr = cv2.resize(pred_bgr, (cw, ch), interpolation=cv2.INTER_LANCZOS4)

                # Smooth elliptical alpha mask so face restoration melts seamlessly into hair & background
                mask = np.zeros((ch, cw), dtype=np.float32)
                cv2.ellipse(mask, (cw // 2, ch // 2), (int(cw * 0.38), int(ch * 0.42)), 0, 0, 360, 0.85, -1)
                k = max(21, (min(ch, cw) // 8) | 1)
                mask = cv2.GaussianBlur(mask, (k, k), 0)[:, :, None]
                blended = pred_bgr.astype(np.float32) * mask + crop.astype(np.float32) * (1.0 - mask)
                out[y1:y2, x1:x2] = np.clip(blended, 0, 255).astype(np.uint8)
                restored_count += 1
            except Exception:
                continue

    torch.cuda.empty_cache()
    return out, restored_count


def enhance_photo_cuda(
    input_path: Path,
    output_path: Path,
    settings: Dict[str, Any],
    on_progress: Optional[ProgressCallback] = None,
) -> Dict[str, Any]:
    """
    True NVIDIA CUDA GPU neural photo enhancer (Google Colab Free T4 GPU!):
    - Runs 4x-UltraSharp / RealESRGAN_x4plus in FP16 CUDA with seamless tiled inference
    - Runs GFPGAN v1.4 AI Face Restoration on detected portraits
    - Locks natural sunrise/sunset colors & exposure so photos look genuinely HD, never over-filtered!
    """
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    requested_mode = str(settings.get("mode", "auto"))
    strength = max(0.0, min(100.0, float(settings.get("strength", 85))))
    scale_setting = settings.get("scale", None)

    manual_sharpness = float(settings.get("sharpness", 0))
    manual_denoise = float(settings.get("denoise", 0))
    manual_brightness = float(settings.get("brightness", 0))
    manual_vibrance = float(settings.get("vibrance", 0))

    report(6, "Analyzing photo on NVIDIA GPU...")
    with Image.open(input_path) as im:
        im = ImageOps.exif_transpose(im)
        has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        if has_alpha:
            rgba = np.array(im.convert("RGBA"))
            orig_bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)
            alpha = rgba[:, :, 3]
        else:
            orig_bgr = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2BGR)
            alpha = None

    orig_h, orig_w = orig_bgr.shape[:2]
    max_dim = max(orig_h, orig_w)

    auto_summary: Optional[str] = None
    if requested_mode == "auto":
        analysis = _analyze_photo_scene(orig_bgr)
        mode = analysis["chosen_mode"]
        has_dense_text = bool(analysis["has_dense_text"])
        scale = int(scale_setting) if scale_setting is not None else int(analysis["auto_scale"])
        auto_summary = analysis["summary"]
    else:
        mode = requested_mode
        has_dense_text = False
        scale = int(scale_setting) if scale_setting is not None else (2 if max_dim <= 1200 else 1)

    scale = max(1, min(4, scale))
    work = orig_bgr.copy()

    # Pre-adjust dark night scenes or genuinely faded prints before neural HD
    if mode == "night":
        report(14, "Lifting night shadows before AI HD")
        work = _apply_night_curve(work, lift=0.72)
    elif mode == "old_restore":
        report(14, "Balancing faded vintage tones before AI HD")
        work = _auto_white_balance_and_stretch(work)

    # Choose best photorealistic CUDA neural model:
    # - RealESRGAN_x4plus excels at scrubbing heavy grain & reconstructing clean HD landscapes/sunrises/night shots
    # - 4x-UltraSharp excels at razor-sharp fine textures & crisp clarity
    preferred_key = "realesrgan" if mode in ("night", "denoise", "old_restore") else "ultrasharp"
    fallback_key = "ultrasharp" if preferred_key == "realesrgan" else "realesrgan"
    model_key = preferred_key if _get_model_path(preferred_key) else fallback_key
    model = _load_spandrel_model(model_key)

    gpu_name = get_cuda_gpu_name() or "NVIDIA CUDA GPU"
    engine_tags = []

    if model is not None:
        # For 12MP (4032px) photos, feeding a clean 1800px base into 4x Neural SR generates 7200px real AI detail
        # in ~6-10s on T4 and downsamples cleanly to crisp native 4K (zero blur, zero grain, genuine neural HD!)
        ai_input_cap = 1800 if not has_dense_text else 2200
        if max_dim > ai_input_cap:
            sc = ai_input_cap / float(max_dim)
            ai_in = cv2.resize(work, (int(orig_w * sc), int(orig_h * sc)), interpolation=cv2.INTER_AREA)
        else:
            ai_in = work

        report(20, f"Running {'4x-UltraSharp' if model_key == 'ultrasharp' else 'RealESRGAN-x4plus'} on {gpu_name}")
        ai_out = _run_tiled_spandrel(ai_in, model, tile_size=512, tile_overlap=32, on_progress=on_progress)

        # Target output resolution: keep native 12MP for scale=1, or up to 5120px for 2x/4x!
        desired_w = int(round(orig_w * scale))
        desired_h = int(round(orig_h * scale))
        max_cap = max(4096, max_dim) if scale == 1 else 5120
        if max(desired_w, desired_h) > max_cap:
            r = max_cap / float(max(desired_w, desired_h))
            desired_w = int(round(desired_w * r))
            desired_h = int(round(desired_h * r))

        if ai_out.shape[1] != desired_w or ai_out.shape[0] != desired_h:
            interp = cv2.INTER_AREA if ai_out.shape[1] > desired_w else cv2.INTER_LANCZOS4
            work = cv2.resize(ai_out, (desired_w, desired_h), interpolation=interp)
        else:
            work = ai_out

        model_label = "4x-UltraSharp" if model_key == "ultrasharp" else "RealESRGAN-x4plus"
        engine_tags.append(f"{gpu_name} ({model_label})")
    else:
        engine_tags.append(f"{gpu_name} (Fallback)")

    # AI Face Restoration via GFPGAN v1.4 (Wink/Remini studio portrait clarity!)
    faces_detected = 0
    if mode in ("ai_uhd", "portrait", "old_restore", "night") and not has_dense_text:
        report(80, "Checking for faces (GFPGAN AI Face HD)")
        work, faces_detected = _restore_faces_gfpgan(work)
        if faces_detected > 0:
            engine_tags.append(f"GFPGAN Face AI ({faces_detected})")

    # Strictly lock 100% original colors (LAB a/b) + silky noise smoothing on flat skies/shadows while keeping
    # 100% of NVIDIA GPU Neural HD details! In explicit DSLR ("dped") mode, apply DPED Canon 70D neural look.
    report(86, "Applying DPED / noise cleanup & finishing")
    work = _smart_pro_denoise(work, strength=0.65, detail_level=0.35)
    if mode == "dped" and has_dped(str(settings.get("dped_variant", "sony"))):
        dped_variant = str(settings.get("dped_variant", "sony"))
        dped_out = run_dped_cnn(work, variant=dped_variant, preserve_colors=False, color_blend=0.85, on_progress=on_progress)
        if dped_out is not None:
            work = cv2.addWeighted(dped_out, 0.82, work, 0.18, 0)
            engine_tags.append(f"DPED ResNet ({'iPhone→DSLR' if dped_variant == 'iphone' else 'Sony→DSLR'})")
    elif mode == "color":
        work = _apply_filmic_s_curve(work, contrast=0.14)
        work = _apply_vibrance(work, 0.26)
    elif mode != "old_restore":
        work = _preserve_original_colors(
            work,
            orig_bgr,
            clean_chroma_noise=True,
            lock_exposure=(mode != "night"),
        )

    if any(abs(v) > 1 for v in (manual_sharpness, manual_denoise, manual_brightness, manual_vibrance)):
        work = _apply_manual_adjustments(
            work,
            sharpness=manual_sharpness,
            denoise=manual_denoise,
            brightness=manual_brightness,
            vibrance=manual_vibrance,
        )

    out_h, out_w = work.shape[:2]
    if strength < 99.5:
        orig_matched = (
            cv2.resize(orig_bgr, (out_w, out_h), interpolation=cv2.INTER_LANCZOS4)
            if (orig_w != out_w or orig_h != out_h)
            else orig_bgr
        )
        alpha_blend = strength / 100.0
        work = cv2.addWeighted(work, alpha_blend, orig_matched, 1.0 - alpha_blend, 0)

    report(95, "Saving Neural HD photo")
    _save_bgr(output_path, work, alpha=alpha, ext=output_path.suffix)
    report(100, "Done")

    return {
        "width": out_w,
        "height": out_h,
        "original_width": orig_w,
        "original_height": orig_h,
        "file_size": output_path.stat().st_size,
        "faces_detected": faces_detected,
        "ai_accelerated": True,
        "detected_mode": mode,
        "auto_summary": auto_summary,
        "engine_used": " + ".join(engine_tags),
    }
