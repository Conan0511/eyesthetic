from __future__ import annotations

import os
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple

import cv2
import numpy as np
from PIL import Image, ImageOps

BASE_DIR = Path(__file__).resolve().parent.parent
REALESRGAN_DIR = BASE_DIR / "bin" / "realesrgan"
REALESRGAN_BIN = REALESRGAN_DIR / "realesrgan-ncnn-vulkan"
REALESRGAN_MODELS = REALESRGAN_DIR / "models"

ProgressCallback = Callable[[int, str], None]


def has_realesrgan() -> bool:
    return REALESRGAN_BIN.exists() and os.access(REALESRGAN_BIN, os.X_OK) and REALESRGAN_MODELS.exists()


def _load_bgr_oriented(path: Path) -> Tuple[np.ndarray, Optional[np.ndarray]]:
    """Load image honoring EXIF orientation, returning (BGR uint8, optional alpha)."""
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im)
        has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        if has_alpha:
            rgba = np.array(im.convert("RGBA"))
            bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)
            alpha = rgba[:, :, 3]
            return bgr, alpha
        rgb = np.array(im.convert("RGB"))
        return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), None


def _save_bgr(path: Path, bgr: np.ndarray, alpha: Optional[np.ndarray] = None, ext: str = ".png") -> None:
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    if alpha is not None and ext.lower() in (".png", ".webp"):
        if alpha.shape[:2] != rgb.shape[:2]:
            alpha = cv2.resize(alpha, (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_LANCZOS4)
        rgba = np.dstack([rgb, alpha])
        Image.fromarray(rgba, mode="RGBA").save(path, quality=95)
    else:
        im = Image.fromarray(rgb, mode="RGB")
        if ext.lower() in (".jpg", ".jpeg"):
            im.save(path, format="JPEG", quality=95, subsampling=0)
        elif ext.lower() == ".webp":
            im.save(path, format="WEBP", quality=95)
        else:
            im.save(path, format="PNG")


def _run_realesrgan(
    bgr: np.ndarray,
    *,
    model: str = "realesrgan-x4plus",
    target_scale: int = 2,
    max_output_side: int = 3840,
    on_progress: Optional[ProgressCallback] = None,
) -> Optional[np.ndarray]:
    """Run Real-ESRGAN Vulkan neural super-resolution on GPU0 with live progress & safe tiling."""
    if not has_realesrgan():
        return None

    h, w = bgr.shape[:2]
    # Tuned for integrated Intel Vulkan GPUs:
    # - realesrgan-x4plus: 720px input -> 2880px 4x AI output in ~20-45s
    # - realesr-animevideov3: 20x faster -> 1280px input in ~3-10s
    ai_input = bgr
    max_ai_in = 720 if model == "realesrgan-x4plus" else 1280
    if max(h, w) > max_ai_in:
        ratio = max_ai_in / float(max(h, w))
        ai_input = cv2.resize(
            bgr,
            (max(16, int(w * ratio)), max(16, int(h * ratio))),
            interpolation=cv2.INTER_AREA,
        )

    native_scale = 2 if model == "realesr-animevideov3" and target_scale <= 2 else 4

    with tempfile.TemporaryDirectory(prefix="eyesthetic_ai_") as tmpdir:
        in_file = Path(tmpdir) / "in.png"
        out_file = Path(tmpdir) / "out.png"
        cv2.imwrite(str(in_file), ai_input)

        cmd = [
            str(REALESRGAN_BIN),
            "-i", str(in_file),
            "-o", str(out_file),
            "-s", str(native_scale),
            "-n", model,
            "-m", str(REALESRGAN_MODELS),
            "-g", "0",
            "-t", "128",
            "-f", "png",
        ]
        try:
            proc = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )
            if proc.stdout:
                for line in proc.stdout:
                    line = line.strip()
                    if line.endswith("%"):
                        try:
                            gpu_pct = float(line[:-1])
                            mapped = int(38 + (gpu_pct / 100.0) * 32)
                            if on_progress:
                                on_progress(mapped, f"Real-ESRGAN GPU AI ({int(gpu_pct)}%)")
                        except Exception:
                            pass
            proc.wait(timeout=240)
            if proc.returncode != 0 or not out_file.exists():
                return None
            out_bgr = cv2.imread(str(out_file), cv2.IMREAD_COLOR)
            if out_bgr is None:
                return None
        except Exception:
            return None

    # Compute clean final target dimensions (downsampling 4x AI -> 2x gives ultra-crisp supersampled edges)
    desired_w = int(round(w * target_scale))
    desired_h = int(round(h * target_scale))
    if max(desired_w, desired_h) > max_output_side:
        cap_ratio = max_output_side / float(max(desired_w, desired_h))
        desired_w = int(round(desired_w * cap_ratio))
        desired_h = int(round(desired_h * cap_ratio))

    if out_bgr.shape[1] != desired_w or out_bgr.shape[0] != desired_h:
        interp = cv2.INTER_AREA if out_bgr.shape[1] > desired_w else cv2.INTER_LANCZOS4
        out_bgr = cv2.resize(out_bgr, (max(16, desired_w), max(16, desired_h)), interpolation=interp)
    return out_bgr


def _apply_clahe_lab(bgr: np.ndarray, clip_limit: float = 2.0, grid: int = 8) -> np.ndarray:
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=(grid, grid))
    l2 = clahe.apply(l)
    return cv2.cvtColor(cv2.merge([l2, a, b]), cv2.COLOR_LAB2BGR)


def _luma_unsharp(bgr: np.ndarray, amount: float = 0.7, radius: float = 1.4, threshold: int = 2) -> np.ndarray:
    """Sharpen luminance channel only to avoid color fringing and chromatic noise."""
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    lf = l.astype(np.float32)
    blurred = cv2.GaussianBlur(lf, (0, 0), sigmaX=radius, sigmaY=radius)
    diff = lf - blurred
    if threshold > 0:
        mask = (np.abs(diff) >= threshold).astype(np.float32)
        diff = diff * mask
    sharpened = np.clip(lf + amount * diff, 0, 255).astype(np.uint8)
    return cv2.cvtColor(cv2.merge([sharpened, a, b]), cv2.COLOR_LAB2BGR)


def _apply_vibrance(bgr: np.ndarray, amount: float) -> np.ndarray:
    """Perceptual vibrance: boosts muted colors more than already-saturated colors (skin-safe)."""
    if abs(amount) < 0.005:
        return bgr
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = cv2.split(hsv)
    s_norm = s / 255.0
    # Skin-tone protection (hue ~5-25 in OpenCV 0-179 scale)
    skin_weight = np.where((h >= 4) & (h <= 26), np.float32(0.45), np.float32(1.0))
    if amount > 0:
        boost = np.float32(amount) * (np.float32(1.0) - s_norm) * skin_weight
        s_new = np.clip(s_norm + boost * s_norm * np.float32(1.4) + boost * np.float32(0.08), 0.0, 1.0) * np.float32(255.0)
    else:
        s_new = np.clip(s_norm * np.float32(1.0 + amount), 0.0, 1.0) * np.float32(255.0)
    hsv_out = cv2.merge([h, s_new.astype(np.float32), v]).astype(np.uint8)
    return cv2.cvtColor(hsv_out, cv2.COLOR_HSV2BGR)


def _apply_night_curve(bgr: np.ndarray, lift: float = 1.0) -> np.ndarray:
    """Lift dark shadows smoothly while preserving highlights and avoiding gray blacks."""
    x = np.linspace(0.0, 1.0, 256, dtype=np.float32)
    # Shadow-weighted gamma curve: boosts darks strongly, tapers smoothly toward highlights
    gamma = max(0.45, 1.0 - 0.42 * lift)
    lifted = np.power(x, gamma)
    # Keep near-blacks anchored with a gentle toe so blacks stay deep, not washed gray
    toe = np.where(x < 0.04, x * (lifted[10] / 0.04), lifted)
    # Protect upper highlights
    y = x * (x ** 2) + toe * (1.0 - x ** 2)
    lut = np.clip(np.round(y * 255.0), 0, 255).astype(np.uint8)

    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    l_lifted = cv2.LUT(l, lut)
    return cv2.cvtColor(cv2.merge([l_lifted, a, b]), cv2.COLOR_LAB2BGR)


def _auto_white_balance_and_stretch(bgr: np.ndarray) -> np.ndarray:
    """Remove yellow/vintage color casts and stretch faded dynamic range."""
    out = bgr.astype(np.float32)
    # Percentile channel stretch (1% - 99%)
    for c in range(3):
        lo, hi = np.percentile(out[:, :, c], (1.2, 98.8))
        if hi - lo > 12:
            out[:, :, c] = (out[:, :, c] - lo) * (255.0 / (hi - lo))
    out = np.clip(out, 0, 255).astype(np.uint8)

    # Gentle LAB neutrality correction (50% toward neutral gray to preserve natural warmth)
    lab = cv2.cvtColor(out, cv2.COLOR_BGR2LAB).astype(np.float32)
    avg_a = np.mean(lab[:, :, 1])
    avg_b = np.mean(lab[:, :, 2])
    lab[:, :, 1] = np.clip(lab[:, :, 1] - (avg_a - 128.0) * 0.45, 0, 255)
    lab[:, :, 2] = np.clip(lab[:, :, 2] - (avg_b - 128.0) * 0.45, 0, 255)
    return cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)


def _portrait_face_refine(bgr: np.ndarray) -> Tuple[np.ndarray, int]:
    """Detect faces and apply Wink-style soft skin polish + virtual fill-light + eye clarity."""
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    if not os.path.exists(cascade_path):
        return bgr, 0

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    h, w = bgr.shape[:2]
    # Run detection on a smaller copy for speed
    scale = min(1.0, 900.0 / float(max(h, w)))
    small_gray = cv2.resize(gray, (int(w * scale), int(h * scale))) if scale < 1.0 else gray
    detector = cv2.CascadeClassifier(cascade_path)
    faces = detector.detectMultiScale(small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(36, 36))

    if len(faces) == 0:
        return bgr, 0

    # Build a soft feathered elliptical mask over detected faces
    mask = np.zeros((h, w), dtype=np.float32)
    for (fx, fy, fw, fh) in faces:
        cx = int((fx + fw * 0.5) / scale)
        cy = int((fy + fh * 0.5) / scale)
        rx = int((fw * 0.58) / scale)
        ry = int((fh * 0.72) / scale)
        cv2.ellipse(mask, (cx, cy), (rx, ry), 0, 0, 360, 1.0, -1)

    blur_k = max(31, (min(h, w) // 18) | 1)
    mask = cv2.GaussianBlur(mask, (blur_k, blur_k), 0)
    mask_3 = mask[:, :, None]

    # Skin-preserving bilateral polish + gentle virtual fill light inside faces
    smooth = cv2.bilateralFilter(bgr, d=9, sigmaColor=42, sigmaSpace=42)
    # Keep 55% natural skin pores so faces never look plastic
    polished = cv2.addWeighted(smooth, 0.45, bgr, 0.55, 0)
    # Subtle virtual fill light on face (+10% shadow lift)
    lab = cv2.cvtColor(polished, cv2.COLOR_BGR2LAB).astype(np.float32)
    lab[:, :, 0] = np.clip(lab[:, :, 0] * 1.06 + 4.0, 0, 255)
    # Subtle warm healthy complexion
    lab[:, :, 1] = np.clip(lab[:, :, 1] + 1.2, 0, 255)
    lab[:, :, 2] = np.clip(lab[:, :, 2] + 1.5, 0, 255)
    face_ready = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)
    # Crisp eyes/eyebrows/lips micro-detail inside face
    face_ready = _luma_unsharp(face_ready, amount=0.65, radius=1.1, threshold=5)

    blended = (face_ready.astype(np.float32) * mask_3 + bgr.astype(np.float32) * (1.0 - mask_3))
    return np.clip(blended, 0, 255).astype(np.uint8), len(faces)


def _apply_filmic_s_curve(bgr: np.ndarray, contrast: float = 0.22) -> np.ndarray:
    x = np.linspace(0.0, 1.0, 256, dtype=np.float32)
    # Smooth S-curve around midpoint 0.5
    s = x - contrast * np.sin(2.0 * np.pi * x) / (2.0 * np.pi)
    lut = np.clip(np.round(s * 255.0), 0, 255).astype(np.uint8)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    return cv2.cvtColor(cv2.merge([cv2.LUT(l, lut), a, b]), cv2.COLOR_LAB2BGR)


def _apply_manual_adjustments(
    bgr: np.ndarray,
    *,
    sharpness: float = 0.0,
    denoise: float = 0.0,
    brightness: float = 0.0,
    vibrance: float = 0.0,
) -> np.ndarray:
    out = bgr
    if denoise > 5:
        h_val = 2.0 + (denoise / 100.0) * 10.0
        out = cv2.fastNlMeansDenoisingColored(out, None, h_val, h_val * 0.85, 7, 17)
    if abs(brightness) > 1:
        lab = cv2.cvtColor(out, cv2.COLOR_BGR2LAB).astype(np.float32)
        lab[:, :, 0] = np.clip(lab[:, :, 0] + brightness * 0.9, 0, 255)
        out = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)
    if abs(vibrance) > 1:
        out = _apply_vibrance(out, vibrance / 100.0 * 0.65)
    if sharpness > 2:
        out = _luma_unsharp(out, amount=(sharpness / 100.0) * 1.15, radius=1.3, threshold=2)
    elif sharpness < -2:
        sigma = abs(sharpness) / 50.0 * 1.2
        out = cv2.GaussianBlur(out, (0, 0), sigmaX=sigma)
    return out


def _analyze_photo_scene(bgr: np.ndarray) -> Dict[str, Any]:
    """Automatically analyze a photo (lighting, faces, fade/cast, blur, size) like Wink's AI Auto."""
    h, w = bgr.shape[:2]
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)

    mean_luma = float(np.mean(l_ch))
    std_luma = float(np.std(l_ch))
    dark_ratio = float(np.mean(l_ch < 55))
    color_cast = float(max(abs(np.mean(a_ch) - 128.0), abs(np.mean(b_ch) - 128.0)))

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    # Estimate sharpness on a normalized 640px preview so scale doesn't skew threshold
    sc = min(1.0, 640.0 / float(max(h, w)))
    small_gray = cv2.resize(gray, (max(16, int(w * sc)), max(16, int(h * sc)))) if sc < 1.0 else gray
    lap_var = float(cv2.Laplacian(small_gray, cv2.CV_64F).var())

    # Quick face count
    faces_count = 0
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    if os.path.exists(cascade_path):
        detector = cv2.CascadeClassifier(cascade_path)
        faces = detector.detectMultiScale(small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(32, 32))
        faces_count = len(faces)

    is_dark = mean_luma < 74.0 or dark_ratio > 0.48
    is_faded = (not is_dark) and (std_luma < 34.0 or color_cast > 16.5)
    is_blurry = lap_var < 140.0
    is_small = max(h, w) < 1600

    # Pick primary restoration profile + plain-English explanation
    reasons = []
    if is_dark:
        chosen_mode = "night"
        reasons.append("Rescued low-light shadows & grain")
    elif is_faded:
        chosen_mode = "old_restore"
        reasons.append("Restored faded colors & balance")
    elif faces_count > 0:
        chosen_mode = "portrait"
        reasons.append(f"Polished portrait ({faces_count} face{'s' if faces_count > 1 else ''})")
    else:
        chosen_mode = "ai_uhd"
        reasons.append("Sharpened blurry details" if is_blurry else "Boosted HD clarity & color")

    if faces_count > 0 and chosen_mode != "portrait":
        reasons.append("Refined face clarity")

    auto_scale = 2 if is_small else 1
    if auto_scale > 1:
        reasons.append("Upscaled 2× HD")

    return {
        "chosen_mode": chosen_mode,
        "has_faces": faces_count > 0,
        "auto_scale": auto_scale,
        "summary": " · ".join(reasons),
    }


def enhance_photo(
    input_path: Path,
    output_path: Path,
    settings: Dict[str, Any],
    on_progress: Optional[ProgressCallback] = None,
) -> Dict[str, Any]:
    """
    Full Wink-inspired photo enhancement pipeline:
    - Smart Auto-Detect scene analysis (default 'auto' mode — true 1-click!)
    - Real-ESRGAN Vulkan GPU Neural Super-Resolution
    - Scene-specific restoration (Portrait, Night View, Old Restore, Denoise, Vivid Color, AI UHD)
    - Wink-style Strength blending (0-100%)
    """
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    requested_mode = str(settings.get("mode", "auto"))
    scale_setting = settings.get("scale", None)
    strength = float(settings.get("strength", 85))
    strength = max(0.0, min(100.0, strength))
    use_ai = bool(settings.get("use_ai_upscale", True))
    ai_model = str(settings.get("ai_model", "realesrgan-x4plus"))

    manual_sharpness = float(settings.get("sharpness", 0))
    manual_denoise = float(settings.get("denoise", 0))
    manual_brightness = float(settings.get("brightness", 0))
    manual_vibrance = float(settings.get("vibrance", 0))

    report(6, "Analyzing your photo...")
    orig_bgr, alpha = _load_bgr_oriented(input_path)
    orig_h, orig_w = orig_bgr.shape[:2]

    auto_summary: Optional[str] = None
    extra_face_refine = False

    if requested_mode == "auto":
        analysis = _analyze_photo_scene(orig_bgr)
        mode = analysis["chosen_mode"]
        extra_face_refine = bool(analysis["has_faces"] and mode != "portrait")
        scale = int(scale_setting) if scale_setting is not None else int(analysis["auto_scale"])
        auto_summary = analysis["summary"]
        report(14, f"AI Auto: {auto_summary}")
    else:
        mode = requested_mode
        scale = int(scale_setting) if scale_setting is not None else 2

    scale = max(1, min(4, scale))

    work = orig_bgr.copy()
    engine_tags = []

    # Pre-clean heavy noise before AI upscaling in Night / Denoise / Old Restore modes
    if mode == "night":
        report(20, "Cleaning low-light sensor grain & compression blocks")
        work = cv2.fastNlMeansDenoisingColored(work, None, 10.5, 10.5, 7, 21)
        report(32, "Smoothly lifting dark shadows before neural restoration")
        # Smooth shadow lift ONLY before AI (no CLAHE before AI, which amplifies dark JPEG blocks)
        work = _apply_night_curve(work, lift=0.85)
    elif mode == "old_restore":
        report(20, "Removing vintage color cast & restoring faded tones")
        work = cv2.medianBlur(work, 3)
        work = cv2.fastNlMeansDenoisingColored(work, None, 6.0, 5.5, 7, 17)
        work = _auto_white_balance_and_stretch(work)
    elif mode == "denoise":
        report(25, "Applying edge-preserving Non-Local Means denoise")
        work = cv2.fastNlMeansDenoisingColored(work, None, 9.5, 8.5, 7, 21)

    # Neural Super-Resolution via Real-ESRGAN Vulkan GPU
    ai_ran = False
    should_run_ai = use_ai and has_realesrgan() and (
        scale > 1 or mode in ("ai_uhd", "old_restore", "portrait")
    )
    if should_run_ai:
        report(38, f"Running Real-ESRGAN GPU neural restoration ({ai_model})")
        ai_res = _run_realesrgan(
            work,
            model=ai_model,
            target_scale=scale,
            max_output_side=3840,
            on_progress=on_progress,
        )
        if ai_res is not None:
            work = ai_res
            ai_ran = True
            engine_tags.append(f"Real-ESRGAN Vulkan ({ai_model})")

    if not ai_ran:
        # Clean Lanczos upscaling fallback (or fast mode)
        desired_w = int(round(orig_w * scale))
        desired_h = int(round(orig_h * scale))
        if max(desired_w, desired_h) > 3840:
            cap_ratio = 3840.0 / float(max(desired_w, desired_h))
            desired_w = int(round(desired_w * cap_ratio))
            desired_h = int(round(desired_h * cap_ratio))
        if desired_w != work.shape[1] or desired_h != work.shape[0]:
            report(50, f"Upscaling resolution ({desired_w}x{desired_h})")
            work = cv2.resize(work, (desired_w, desired_h), interpolation=cv2.INTER_LANCZOS4)
        engine_tags.append("OpenCV Lanczos + LAB Clarity")

    report(72, f"Applying {mode.replace('_', ' ').title()} finishing pass")
    faces_detected = 0

    if mode == "ai_uhd":
        work = _apply_clahe_lab(work, clip_limit=1.7, grid=8)
        work = _luma_unsharp(work, amount=0.75 if not ai_ran else 0.42, radius=1.35, threshold=2)
        work = _apply_filmic_s_curve(work, contrast=0.14)
        work = _apply_vibrance(work, 0.16)
    elif mode == "portrait":
        work, faces_detected = _portrait_face_refine(work)
        work = _apply_clahe_lab(work, clip_limit=1.45, grid=8)
        work = _luma_unsharp(work, amount=0.55 if not ai_ran else 0.35, radius=1.2, threshold=3)
        work = _apply_vibrance(work, 0.14)
        if faces_detected > 0:
            engine_tags.append(f"Face Refine ({faces_detected} face{'s' if faces_detected > 1 else ''})")
    elif mode == "night":
        # Gentle local contrast AFTER neural cleanup so dark skies stay clean
        work = _apply_clahe_lab(work, clip_limit=1.55, grid=8)
        work = _luma_unsharp(work, amount=0.55 if not ai_ran else 0.32, radius=1.3, threshold=3)
        work = _apply_filmic_s_curve(work, contrast=0.14)
        work = _apply_vibrance(work, 0.22)
    elif mode == "old_restore":
        work = _apply_clahe_lab(work, clip_limit=1.9, grid=8)
        work = _luma_unsharp(work, amount=0.60 if not ai_ran else 0.38, radius=1.25, threshold=2)
        work = _apply_vibrance(work, 0.28)
    elif mode == "denoise":
        work = _apply_clahe_lab(work, clip_limit=1.5, grid=8)
        work = _luma_unsharp(work, amount=0.70, radius=1.4, threshold=3)
        work = _apply_vibrance(work, 0.10)
    elif mode == "color":
        work = _apply_clahe_lab(work, clip_limit=2.1, grid=8)
        work = _apply_filmic_s_curve(work, contrast=0.28)
        work = _apply_vibrance(work, 0.42)
        work = _luma_unsharp(work, amount=0.55, radius=1.3, threshold=2)

    # If Auto mode detected faces inside a night/old photo, also polish the face gently
    if extra_face_refine and faces_detected == 0:
        work, faces_detected = _portrait_face_refine(work)
        if faces_detected > 0:
            engine_tags.append(f"Face Refine ({faces_detected} face{'s' if faces_detected > 1 else ''})")

    # Apply manual user fine-tune sliders if touched
    if any(abs(v) > 1 for v in (manual_sharpness, manual_denoise, manual_brightness, manual_vibrance)):
        report(84, "Applying custom fine-tune sliders")
        work = _apply_manual_adjustments(
            work,
            sharpness=manual_sharpness,
            denoise=manual_denoise,
            brightness=manual_brightness,
            vibrance=manual_vibrance,
        )

    # Wink-style Strength Blend (0-100%)
    report(90, f"Blending enhancement strength ({int(strength)}%)")
    out_h, out_w = work.shape[:2]
    if strength < 99.5:
        orig_matched = (
            cv2.resize(orig_bgr, (out_w, out_h), interpolation=cv2.INTER_LANCZOS4)
            if (orig_w != out_w or orig_h != out_h)
            else orig_bgr
        )
        alpha_blend = strength / 100.0
        work = cv2.addWeighted(work, alpha_blend, orig_matched, 1.0 - alpha_blend, 0)

    report(96, "Saving enhanced photo")
    _save_bgr(output_path, work, alpha=alpha, ext=output_path.suffix)
    report(100, "Done")

    return {
        "width": out_w,
        "height": out_h,
        "original_width": orig_w,
        "original_height": orig_h,
        "file_size": output_path.stat().st_size,
        "faces_detected": faces_detected,
        "ai_accelerated": ai_ran,
        "detected_mode": mode,
        "auto_summary": auto_summary,
        "engine_used": " + ".join(engine_tags),
    }
