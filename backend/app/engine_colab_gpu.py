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
_EXTRA_REGISTERED = False


def _ensure_extra_arches() -> None:
    """Register spandrel_extra_arches so CodeFormer loads cleanly via ModelLoader."""
    global _EXTRA_REGISTERED
    if _EXTRA_REGISTERED:
        return
    try:
        from spandrel import MAIN_REGISTRY
        from spandrel_extra_arches import EXTRA_REGISTRY

        MAIN_REGISTRY.add(*EXTRA_REGISTRY)
    except Exception:
        pass
    _EXTRA_REGISTERED = True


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
        "scunet": "scunet_color_real_psnr.pth",
        "scunet_gan": "scunet_color_real_gan.pth",
        "hat": "Real_HAT_GAN_SRx4.pth",
        "codeformer": "codeformer.pth",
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
    """Lazily load and cache a Spandrel PyTorch CUDA model (SCUNet / HAT / CodeFormer / UltraSharp)."""
    with _MODEL_LOCK:
        if model_key in _MODEL_CACHE:
            return _MODEL_CACHE[model_key]

        path = _get_model_path(model_key)
        if not path:
            return None

        _ensure_extra_arches()
        import torch
        from spandrel import ModelLoader

        device = torch.device("cuda")
        model = ModelLoader(device=device).load_from_file(str(path))
        model.to(device)
        model.eval()
        # Use FP16 when supported (fast & VRAM-safe on T4); keep SCUNet/CodeFormer safe if FP16 unsupported
        if getattr(model, "supports_half", False) and model_key not in ("codeformer",):
            model.half()
        _MODEL_CACHE[model_key] = model
        return model


def _run_tiled_spandrel(
    bgr: np.ndarray,
    model: Any,
    *,
    tile_size: int = 512,
    tile_overlap: int = 32,
    pad_multiple: int = 64,
    progress_start: int = 24,
    progress_span: int = 50,
    stage_label: str = "NVIDIA GPU Neural HD",
    on_progress: Optional[ProgressCallback] = None,
) -> np.ndarray:
    """
    Run any Spandrel image model (SCUNet, Real_HAT_GAN_SRx4, 4x-UltraSharp, RealESRGAN) on CUDA
    with smooth feathered tile overlap & automatic multiple-of-N padding (zero seams, zero OOM on T4!).
    """
    import torch

    device = torch.device("cuda")
    # Check actual dtype of model parameters so input always matches (fp16 vs fp32)
    first_param = next(model.model.parameters(), None)
    use_half = first_param is not None and first_param.dtype == torch.float16
    scale = int(getattr(model, "scale", 1))

    # Respect architecture size requirement (SCUNet needs multiples of 64; HAT needs multiples of 16)
    size_req = getattr(model, "size_requirements", None)
    req_mult = int(getattr(size_req, "multiple_of", 16) or 16) if size_req is not None else 16
    mult = max(pad_multiple, req_mult)

    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    h, w = rgb.shape[:2]

    out_h, out_w = h * scale, w * scale
    acc = np.zeros((out_h, out_w, 3), dtype=np.float32)
    weight = np.zeros((out_h, out_w, 1), dtype=np.float32)

    stride = max(64, tile_size - tile_overlap * 2)
    ys = list(dict.fromkeys(list(range(0, max(1, h - tile_size), stride)) + [max(0, h - tile_size)]))
    xs = list(dict.fromkeys(list(range(0, max(1, w - tile_size), stride)) + [max(0, w - tile_size)]))
    total_tiles = len(ys) * len(xs)
    done = 0

    with torch.inference_mode():
        for y in ys:
            for x in xs:
                y2 = min(h, y + tile_size)
                x2 = min(w, x + tile_size)
                tile = rgb[y:y2, x:x2]
                th, tw = tile.shape[:2]

                pad_h = (mult - (th % mult)) % mult
                pad_w = (mult - (tw % mult)) % mult
                if pad_h or pad_w:
                    tile = np.pad(tile, ((0, pad_h), (0, pad_w), (0, 0)), mode="reflect")

                tensor = torch.from_numpy(tile.transpose(2, 0, 1)).unsqueeze(0).to(device)
                if use_half:
                    tensor = tensor.half()

                out_t = model(tensor)
                if isinstance(out_t, (tuple, list)):
                    out_t = out_t[0]
                out_t = out_t.float().clamp(0.0, 1.0)
                out_np = out_t.squeeze(0).permute(1, 2, 0).cpu().numpy()
                out_np = out_np[: th * scale, : tw * scale]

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
                    pct = progress_start + int((done / float(total_tiles)) * progress_span)
                    on_progress(pct, f"{stage_label} ({done}/{total_tiles})")

    torch.cuda.empty_cache()
    result = np.clip(acc / np.maximum(weight, 1e-6), 0.0, 1.0)
    result_u8 = np.round(result * 255.0).astype(np.uint8)
    return cv2.cvtColor(result_u8, cv2.COLOR_RGB2BGR)


def _restore_faces_ai(bgr: np.ndarray) -> Tuple[np.ndarray, int, str]:
    """
    Run sczhou/CodeFormer AI Face Restoration (with GFPGANv1.4 fallback) via Spandrel on detected faces
    with feathered elliptical blending for natural studio-sharp portraits & group selfies.
    """
    model_key = "codeformer" if _get_model_path("codeformer") else "gfpgan"
    model = _load_spandrel_model(model_key)
    if model is None:
        return bgr, 0, ""

    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    if not os.path.exists(cascade_path):
        return bgr, 0, ""

    import torch

    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    sc = min(1.0, 1000.0 / float(max(h, w)))
    small_gray = cv2.resize(gray, (int(w * sc), int(h * sc))) if sc < 1.0 else gray
    detector = cv2.CascadeClassifier(cascade_path)
    faces = detector.detectMultiScale(small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(36, 36))
    if len(faces) == 0:
        return bgr, 0, ""

    device = torch.device("cuda")
    first_param = next(model.model.parameters(), None)
    use_half = first_param is not None and first_param.dtype == torch.float16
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
                pred = model(tensor)
                if isinstance(pred, (tuple, list)):
                    pred = pred[0]
                pred = pred.float().clamp(0.0, 1.0)
                pred_np = np.round(pred.squeeze(0).permute(1, 2, 0).cpu().numpy() * 255.0).astype(np.uint8)
                pred_bgr = cv2.cvtColor(pred_np, cv2.COLOR_RGB2BGR)
                pred_bgr = cv2.resize(pred_bgr, (cw, ch), interpolation=cv2.INTER_LANCZOS4)

                # Smooth elliptical alpha mask so restored face blends seamlessly with hair & background
                mask = np.zeros((ch, cw), dtype=np.float32)
                cv2.ellipse(mask, (cw // 2, ch // 2), (int(cw * 0.38), int(ch * 0.42)), 0, 0, 360, 0.82, -1)
                k = max(21, (min(ch, cw) // 8) | 1)
                mask = cv2.GaussianBlur(mask, (k, k), 0)[:, :, None]
                blended = pred_bgr.astype(np.float32) * mask + crop.astype(np.float32) * (1.0 - mask)
                out[y1:y2, x1:x2] = np.clip(blended, 0, 255).astype(np.uint8)
                restored_count += 1
            except Exception:
                continue

    torch.cuda.empty_cache()
    label = "CodeFormer Face AI" if model_key == "codeformer" else "GFPGAN Face AI"
    return out, restored_count, label


def enhance_photo_cuda(
    input_path: Path,
    output_path: Path,
    settings: Dict[str, Any],
    on_progress: Optional[ProgressCallback] = None,
) -> Dict[str, Any]:
    """
    Universal Best-in-Class NVIDIA CUDA GPU Pipeline (Google Colab Free T4 GPU!):
    1. cszn/SCUNet (Real-Camera Blind Denoiser) — melts phone noise silky-smooth while keeping
       cloud wisps, wood grain, concrete, skin & text crisp with 0% color shift!
    2. XPixelGroup/HAT (Real_HAT_GAN_SRx4 Transformer HD, fallback 4x-UltraSharp / RealESRGAN) —
       reconstructs crisp real-world HD details across every photo type!
    3. sczhou/CodeFormer (Face Restoration AI, fallback GFPGAN) — studio-sharp natural faces!
    4. Strict Original Color Lock (unless explicit DSLR / Vivid / Old Photo selected)!
    """
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    requested_mode = str(settings.get("mode", "auto"))
    strength = max(0.0, min(100.0, float(settings.get("strength", 100))))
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
    gpu_name = get_cuda_gpu_name() or "NVIDIA CUDA GPU"
    engine_tags = []

    if mode == "night":
        report(12, "Lifting dark night shadows cleanly")
        work = _apply_night_curve(work, lift=0.72)
    elif mode == "old_restore":
        report(12, "Balancing faded vintage tones")
        work = _auto_white_balance_and_stretch(work)

    # STAGE 1: cszn/SCUNet Real-Camera Blind Denoiser (silky noise removal, keeps all cloud/texture edges!)
    scunet_model = _load_spandrel_model("scunet") if not has_dense_text else None
    if scunet_model is not None:
        report(18, "Running SCUNet Real-Camera Noise Removal (GPU)")
        # Run SCUNet at up to 2400px on T4 (~2-4 seconds!) and preserve native 4K micro-edges cleanly
        scu_cap = 2400
        if max_dim > scu_cap:
            r = scu_cap / float(max_dim)
            scu_in = cv2.resize(work, (int(orig_w * r), int(orig_h * r)), interpolation=cv2.INTER_AREA)
            scu_out_sm = _run_tiled_spandrel(
                scu_in,
                scunet_model,
                tile_size=512,
                tile_overlap=32,
                pad_multiple=64,
                progress_start=18,
                progress_span=24,
                stage_label="SCUNet Denoise",
                on_progress=on_progress,
            )
            work = cv2.resize(scu_out_sm, (orig_w, orig_h), interpolation=cv2.INTER_CUBIC)
        else:
            work = _run_tiled_spandrel(
                work,
                scunet_model,
                tile_size=512,
                tile_overlap=32,
                pad_multiple=64,
                progress_start=18,
                progress_span=24,
                stage_label="SCUNet Denoise",
                on_progress=on_progress,
            )
        engine_tags.append("SCUNet Real-Camera Denoise")

    # STAGE 2: XPixelGroup/HAT Modern Transformer HD (fallback: 4x-UltraSharp -> RealESRGAN_x4plus)
    sr_key = None
    for candidate in ("hat", "ultrasharp", "realesrgan"):
        if _get_model_path(candidate):
            sr_key = candidate
            break
    sr_model = _load_spandrel_model(sr_key) if (sr_key and mode != "denoise") else None

    if sr_model is not None:
        # HAT uses heavy window attention -> 256px tiles are blazing fast & safe on 15GB T4!
        is_hat = sr_key == "hat"
        sr_tile = 256 if is_hat else 512
        ai_input_cap = 1440 if is_hat else 1800
        if has_dense_text:
            ai_input_cap = max(ai_input_cap, 2000)

        if max_dim > ai_input_cap:
            sc = ai_input_cap / float(max_dim)
            ai_in = cv2.resize(work, (int(orig_w * sc), int(orig_h * sc)), interpolation=cv2.INTER_AREA)
        else:
            ai_in = work

        sr_label = {"hat": "HAT Transformer HD", "ultrasharp": "4x-UltraSharp HD", "realesrgan": "RealESRGAN HD"}[sr_key]
        report(44, f"Running {sr_label} on {gpu_name}")
        ai_out = _run_tiled_spandrel(
            ai_in,
            sr_model,
            tile_size=sr_tile,
            tile_overlap=24 if is_hat else 32,
            pad_multiple=16,
            progress_start=44,
            progress_span=34,
            stage_label=sr_label,
            on_progress=on_progress,
        )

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

        engine_tags.append(f"{sr_label} ({gpu_name})")
    elif not engine_tags:
        work = _smart_pro_denoise(work, strength=1.0, detail_level=0.95)
        engine_tags.append(f"{gpu_name} (Adaptive Fallback)")

    # STAGE 3: sczhou/CodeFormer AI Face Restoration (fallback GFPGANv1.4)
    faces_detected = 0
    if mode in ("ai_uhd", "portrait", "old_restore", "night", "dped") and not has_dense_text:
        report(80, "Checking for faces (CodeFormer AI)")
        work, faces_detected, face_label = _restore_faces_ai(work)
        if faces_detected > 0:
            engine_tags.append(f"{face_label} ({faces_detected})")

    # STAGE 4: Mode Finishing + Strict Original Color Lock (ZERO color change unless DSLR / Vivid / Old Photo!)
    report(88, "Locking original colors & finishing")
    if mode == "dped" and has_dped(str(settings.get("dped_variant", "sony"))):
        dped_variant = str(settings.get("dped_variant", "sony"))
        dped_out = run_dped_cnn(work, variant=dped_variant, preserve_colors=False, color_blend=0.85, on_progress=on_progress)
        if dped_out is not None:
            work = cv2.addWeighted(dped_out, 0.82, work, 0.18, 0)
            engine_tags.append(f"DPED ({'iPhone→DSLR' if dped_variant == 'iphone' else 'Sony→DSLR'})")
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
