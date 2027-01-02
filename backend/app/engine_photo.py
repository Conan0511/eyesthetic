from __future__ import annotations

import os
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple

import cv2
import numpy as np
from PIL import Image, ImageOps

from .engine_dped import has_dped, run_dped_cnn

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except Exception:
    pass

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
    """
    Run Real-ESRGAN Vulkan neural super-resolution on GPU0 WITHOUT EVER downscaling the input!
    Downscaling before Real-ESRGAN destroys real pixels and turns small text into gibberish.
    Only invoked on genuinely low/medium-res images where native-resolution AI runs cleanly.
    """
    if not has_realesrgan():
        return None

    h, w = bgr.shape[:2]
    max_dim = max(h, w)

    # Safety guard: NEVER shrink real pixels before neural upscaling.
    # For medium images (850..1400px), switch to the 20x faster realesr-animevideov3 2x model at full native res.
    effective_model = model
    if max_dim > 1400:
        return None
    if max_dim > 850 and effective_model == "realesrgan-x4plus":
        effective_model = "realesr-animevideov3"

    native_scale = 2 if effective_model == "realesr-animevideov3" and target_scale <= 2 else 4

    with tempfile.TemporaryDirectory(prefix="eyesthetic_ai_") as tmpdir:
        in_file = Path(tmpdir) / "in.png"
        out_file = Path(tmpdir) / "out.png"
        cv2.imwrite(str(in_file), bgr)

        cmd = [
            str(REALESRGAN_BIN),
            "-i", str(in_file),
            "-o", str(out_file),
            "-s", str(native_scale),
            "-n", effective_model,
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
                                on_progress(mapped, f"AI Neural Restoration ({int(gpu_pct)}%)")
                        except Exception:
                            pass
            proc.wait(timeout=180)
            if proc.returncode != 0 or not out_file.exists():
                return None
            out_bgr = cv2.imread(str(out_file), cv2.IMREAD_COLOR)
            if out_bgr is None:
                return None
        except Exception:
            return None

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


def _apply_clahe_lab(bgr: np.ndarray, clip_limit: float = 1.8, grid: int = 8) -> np.ndarray:
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=(grid, grid))
    l2 = clahe.apply(l)
    return cv2.cvtColor(cv2.merge([l2, a, b]), cv2.COLOR_LAB2BGR)


def _luma_unsharp(bgr: np.ndarray, amount: float = 0.7, radius: float = 1.2, threshold: int = 3) -> np.ndarray:
    """Sharpen luminance channel only so edges & small text get crisper with zero color fringing."""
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


def _estimate_noise_profile(l_f: np.ndarray, a_f: np.ndarray, b_f: np.ndarray) -> Dict[str, float]:
    """
    Universal multi-scale noise profiler (DSLR, iPhone HEIC, compressed JPEG, night shots, screenshots):
    Measures true random grain at 1x, 2x, and 4x scales strictly on the flattest patches so real textures
    (wood, concrete, fabric, hair, text, food) are NEVER mistaken for noise!
    """
    h, w = l_f.shape

    def scale_noise(img: np.ndarray, dark_only: bool = False) -> float:
        sm = cv2.GaussianBlur(img, (0, 0), 1.4)
        gx = cv2.Sobel(sm, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(sm, cv2.CV_32F, 0, 1, ksize=3)
        g = cv2.magnitude(gx, gy)
        hp = np.abs(img - cv2.GaussianBlur(img, (5, 5), 1.1))
        thresh = float(np.percentile(g, 35))
        mask = g <= max(thresh, 3.0)
        if dark_only:
            mask = mask & (img < 85.0)
        if int(np.sum(mask)) < 300:
            return 0.0
        return float(np.percentile(hp[mask], 75))

    s1 = scale_noise(l_f)
    s1_dark = scale_noise(l_f, dark_only=True)
    l2 = cv2.resize(l_f, (max(32, w // 2), max(32, h // 2)), interpolation=cv2.INTER_AREA)
    s2 = scale_noise(l2)
    s2_dark = scale_noise(l2, dark_only=True)
    l4 = cv2.resize(l_f, (max(32, w // 4), max(32, h // 4)), interpolation=cv2.INTER_AREA)
    s4 = scale_noise(l4)
    s4_dark = scale_noise(l4, dark_only=True)

    a2 = cv2.resize(a_f, (max(32, w // 2), max(32, h // 2)), interpolation=cv2.INTER_AREA)
    b2 = cv2.resize(b_f, (max(32, w // 2), max(32, h // 2)), interpolation=cv2.INTER_AREA)
    chroma_n = max(scale_noise(a2), scale_noise(b2))

    return {
        "s1": s1,
        "s1_dark": s1_dark,
        "s2": s2,
        "s2_dark": s2_dark,
        "s4": s4,
        "s4_dark": s4_dark,
        "chroma": chroma_n,
    }


def _smart_pro_denoise(
    bgr: np.ndarray,
    strength: float = 1.0,
    detail_level: float = 0.0,
) -> np.ndarray:
    """
    Universal Full-Resolution Adaptive Photo Enhancer (Works on EVERY photo type — ZERO Color Change!):
    - Automatically measures this specific photo's noise profile in midtones & shadows (1x, 2x, 4x + chroma).
    - Full-resolution 2-band edge-preserving smoothstep shrinkage (NEVER downscales the photo!):
      erases random grain & JPEG blotches cleanly while keeping wood, concrete, text, skin, hair & wispy
      cloud edges 100% sharp and natural!
    - Noise-gated optical clarity sharpens ONLY real high-SNR details above the noise floor.
    - Locks 100% original LAB a/b colors with tight speckle-only chroma cleanup.
    """
    hh, ww = bgr.shape[:2]
    max_d = max(hh, ww)
    res_scale = max(1.0, max_d / 1600.0)

    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    lf = l.astype(np.float32)
    af = a.astype(np.float32)
    bf = b.astype(np.float32)

    np_stats = _estimate_noise_profile(lf, af, bf)
    fine_noise = max(np_stats["s1"], np_stats["s2"] * 0.85)
    coarse_noise = max(np_stats["s2"], np_stats["s4"] * 1.1)
    dark_extra = max(
        0.0,
        max(
            np_stats["s1_dark"] - np_stats["s1"],
            np_stats["s2_dark"] - np_stats["s2"],
            np_stats["s4_dark"] - np_stats["s4"],
        ),
    )

    # Multi-channel LAB structure map (protects BOTH crisp edges AND soft color-only cloud wisps!)
    l_sm = cv2.GaussianBlur(lf, (0, 0), sigmaX=1.0 * res_scale)
    a_sm = cv2.GaussianBlur(af, (0, 0), sigmaX=1.6 * res_scale)
    b_sm = cv2.GaussianBlur(bf, (0, 0), sigmaX=1.6 * res_scale)
    gl = cv2.magnitude(cv2.Sobel(l_sm, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(l_sm, cv2.CV_32F, 0, 1, ksize=3))
    ga = cv2.magnitude(cv2.Sobel(a_sm, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(a_sm, cv2.CV_32F, 0, 1, ksize=3))
    gb = cv2.magnitude(cv2.Sobel(b_sm, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(b_sm, cv2.CV_32F, 0, 1, ksize=3))
    struct = np.sqrt(gl * gl + (2.2 * ga) ** 2 + (2.2 * gb) ** 2)

    # 1) Tight Edge-Preserving Chroma Denoise (removes ONLY color speckles, ZERO color bleed or hue shift!)
    chroma_sig = float(np.clip((5.5 + np_stats["chroma"] * 3.5) * strength, 4.5, 13.0))
    sc_c = min(1.0, 1800.0 / float(max_d))
    cw, ch = max(16, int(ww * sc_c)), max(16, int(hh * sc_c))
    a_cl = cv2.bilateralFilter(cv2.resize(a, (cw, ch), interpolation=cv2.INTER_AREA), d=7, sigmaColor=chroma_sig, sigmaSpace=10.0)
    b_cl = cv2.bilateralFilter(cv2.resize(b, (cw, ch), interpolation=cv2.INTER_AREA), d=7, sigmaColor=chroma_sig, sigmaSpace=10.0)
    a_cl_f = cv2.resize(a_cl, (ww, hh), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    b_cl_f = cv2.resize(b_cl, (ww, hh), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    edge_c = np.clip((struct - 4.0) / 14.0, 0.0, 1.0)
    c_mix = np.clip(0.85 - 0.50 * edge_c, 0.25, 0.85)
    a_out = np.clip(a_cl_f * c_mix + af * (1.0 - c_mix), 0, 255).astype(np.uint8)
    b_out = np.clip(b_cl_f * c_mix + bf * (1.0 - c_mix), 0, 255).astype(np.uint8)

    # 2) Full-Resolution 2-Band Edge-Preserving Soft-Thresholding Denoise (100% native pixels!)
    sig_fine = float(np.clip((4.5 + fine_noise * 3.2) * strength, 4.0, 14.0))
    l_base1 = cv2.bilateralFilter(lf, d=5, sigmaColor=sig_fine, sigmaSpace=5.5)
    detail1 = lf - l_base1

    sig_r2 = float(np.clip((0.045 + coarse_noise * 0.025 + dark_extra * 0.02) * strength, 0.04, 0.14))
    l_base2 = cv2.edgePreservingFilter(
        cv2.cvtColor(np.clip(l_base1, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR),
        flags=cv2.RECURS_FILTER,
        sigma_s=22.0,
        sigma_r=sig_r2,
    )[:, :, 0].astype(np.float32)
    detail2 = l_base1 - l_base2

    shadow_factor = np.clip((92.0 - lf) / 52.0, 0.0, 1.0)
    tau1 = (1.6 + fine_noise * 1.45 + shadow_factor * (0.9 + dark_extra * 1.8)) * strength
    tau2 = (1.4 + coarse_noise * 1.55 + shadow_factor * (1.2 + dark_extra * 2.2)) * strength

    def soft_shrink(d: np.ndarray, tau: np.ndarray) -> np.ndarray:
        ad = np.abs(d)
        keep = np.clip((ad - tau * 0.65) / np.maximum(tau * 1.55, 1e-4), 0.0, 1.0)
        return d * (keep * keep * (3.0 - 2.0 * keep))

    struct_protect = np.clip((struct - 6.0) / 18.0, 0.0, 1.0)
    d1_clean = soft_shrink(detail1, tau1 * (1.0 - 0.55 * struct_protect))
    d2_clean = soft_shrink(detail2, tau2 * (1.0 - 0.65 * struct_protect))
    l_clean = np.clip(l_base2 + d2_clean + d1_clean, 0.0, 255.0)

    # 3) Universal Noise-Gated Optical Clarity (clearer real details on EVERY photo — NEVER amplifies noise!)
    if detail_level > 0.01:
        fine_blur = cv2.GaussianBlur(l_clean, (0, 0), sigmaX=1.15 * res_scale)
        fine_hp = l_clean - fine_blur
        med_blur = cv2.GaussianBlur(l_clean, (0, 0), sigmaX=4.8 * res_scale)
        med_hp = l_clean - med_blur

        noise_gate = 2.0 + fine_noise * 1.2 + shadow_factor * (1.5 + dark_extra * 2.0)
        fine_gate = np.clip((np.abs(fine_hp) - noise_gate) / 3.5, 0.0, 1.0)
        struct_gate = np.clip((struct - 4.5) / 14.0, 0.0, 1.0)

        boost_fine = np.clip(fine_hp, -11.0, 11.0) * fine_gate * (0.55 * detail_level)
        boost_med = np.clip(med_hp, -10.0, 10.0) * struct_gate * (0.24 * detail_level)
        l_enh = np.clip(l_clean + boost_fine + boost_med, 0.0, 255.0)
    else:
        l_enh = l_clean

    drift = float(np.mean(l_enh)) - float(np.mean(lf))
    if abs(drift) > 0.15:
        l_enh = np.clip(l_enh - drift, 0.0, 255.0)

    # Sub-LSB dithering prevents 8-bit gradient banding on smooth skies & UI backgrounds
    rng = np.random.default_rng(42)
    dither = (rng.random((hh, ww), dtype=np.float32) - rng.random((hh, ww), dtype=np.float32)) * 0.38
    l_u8 = np.clip(np.round(l_enh + dither), 0, 255).astype(np.uint8)

    return cv2.cvtColor(cv2.merge([l_u8, a_out, b_out]), cv2.COLOR_LAB2BGR)


def _silky_edge_polish(bgr: np.ndarray, smooth_mix: float = 0.35) -> np.ndarray:
    """
    Light domain-transform smoothing that melts away JPEG fuzz on flat surfaces
    (paint, sky, skin) while leaving real textures & sharp boundaries intact.
    """
    smooth = cv2.edgePreservingFilter(bgr, flags=cv2.RECURS_FILTER, sigma_s=28, sigma_r=0.14)
    return cv2.addWeighted(smooth, smooth_mix, bgr, 1.0 - smooth_mix, 0)


def _edge_aware_detail_boost(
    bgr: np.ndarray,
    *,
    detail_mix: float = 0.55,
    texture_gain: float = 0.85,
    preserve_brightness: bool = True,
) -> np.ndarray:
    """
    Edge-aware fine detail enhancement (smooth boundaries + rich, popping real textures!):
    1) cv2.detailEnhance amplifies real micro-textures (badges, brick, fabric, foliage, hair, lettering)
       without creating harsh black/white halo rings along strong edges.
    2) Bilateral luminance detail extraction (L - bilateral(L)) boosts fine internal detail while
       mathematically staying near-zero across strong curved edges (keeps edges silky smooth!).
    """
    orig_ref = bgr
    out = bgr

    # Stage 1: Subtle domain-transform detail refinement (keeps fabric, skin & stone natural — never gritty!)
    if detail_mix > 0.01:
        detailed = cv2.detailEnhance(out, sigma_s=10, sigma_r=0.11)
        lab_orig = cv2.cvtColor(out, cv2.COLOR_BGR2LAB)
        lab_det = cv2.cvtColor(detailed, cv2.COLOR_BGR2LAB)
        l_orig_f = lab_orig[:, :, 0].astype(np.float32)
        l_det_f = lab_det[:, :, 0].astype(np.float32)
        # Clamp per-pixel detail delta strictly so textures never look "fried" or over-crispy
        delta = np.clip(l_det_f - l_orig_f, -10.0, 10.0)
        # Strict shadow guard: ZERO sharpening in dark shadows (L < 55) so ISO shadow grain never comes back!
        shadow_guard = np.clip((l_orig_f - 55.0) / 45.0, 0.0, 1.0)
        l_blend = np.clip(l_orig_f + delta * detail_mix * shadow_guard, 0, 255).astype(np.uint8)
        out = cv2.cvtColor(cv2.merge([l_blend, lab_orig[:, :, 1], lab_orig[:, :, 2]]), cv2.COLOR_LAB2BGR)

    # Stage 2: Gentle bilateral micro-definition (softly refines edges without adding grit)
    if texture_gain > 0.01:
        lab = cv2.cvtColor(out, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        lf = l.astype(np.float32)
        base = cv2.bilateralFilter(l, d=5, sigmaColor=20, sigmaSpace=20).astype(np.float32)
        tex = np.clip(lf - base, -8.0, 8.0)
        gate = np.clip((np.abs(tex) - 2.0) / 3.5, 0.0, 1.0)
        shadow_guard = np.clip((lf - 55.0) / 45.0, 0.0, 1.0)
        l_pop = np.clip(lf + texture_gain * tex * gate * shadow_guard, 0, 255).astype(np.uint8)
        out = cv2.cvtColor(cv2.merge([l_pop, a, b]), cv2.COLOR_LAB2BGR)

    if preserve_brightness:
        out = _preserve_exposure(out, orig_ref)
    return out


def _multi_scale_clarity(
    bgr: np.ndarray,
    clarity: float = 0.20,
    micro_sharp: float = 0.35,
    preserve_brightness: bool = True,
) -> np.ndarray:
    """
    Soft, anti-halo optical definition (smooth edges instead of crunchy oversharpening!):
    - Strictly clamps high-frequency boosts so zoomed-in edges stay smooth and natural with zero ringing.
    """
    h, w = bgr.shape[:2]
    res_factor = min(2.0, max(1.0, max(h, w) / 1600.0))

    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    lf = l.astype(np.float32)
    orig_mean = float(np.mean(lf))

    if clarity > 0.01:
        med_sigma = 4.5 * res_factor
        med_blur = cv2.GaussianBlur(lf, (0, 0), sigmaX=med_sigma, sigmaY=med_sigma)
        med_detail = np.clip(lf - med_blur, -14.0, 14.0)
        lf = np.clip(lf + clarity * med_detail, 0, 255)

    if micro_sharp > 0.01:
        fine_sigma = 1.25 * (0.75 + 0.25 * res_factor)
        fine_blur = cv2.GaussianBlur(lf, (0, 0), sigmaX=fine_sigma, sigmaY=fine_sigma)
        fine_detail = np.clip(lf - fine_blur, -10.0, 10.0)
        gate = np.clip((np.abs(fine_detail) - 3.5) / 5.5, 0.0, 1.0)
        lf = np.clip(lf + micro_sharp * fine_detail * gate, 0, 255)

    if preserve_brightness:
        drift = float(np.mean(lf)) - orig_mean
        if abs(drift) > 0.15:
            lf = np.clip(lf - drift, 0, 255)

    return cv2.cvtColor(cv2.merge([lf.astype(np.uint8), a, b]), cv2.COLOR_LAB2BGR)


def _preserve_exposure(enhanced_bgr: np.ndarray, ref_bgr: np.ndarray) -> np.ndarray:
    """Keep the enhanced photo's overall brightness faithful to the original photo."""
    ref_lab = cv2.cvtColor(ref_bgr, cv2.COLOR_BGR2LAB)
    enh_lab = cv2.cvtColor(enhanced_bgr, cv2.COLOR_BGR2LAB)
    ref_mean = float(np.mean(ref_lab[:, :, 0]))
    enh_l = enh_lab[:, :, 0].astype(np.float32)
    drift = float(np.mean(enh_l)) - ref_mean
    if abs(drift) > 0.25:
        enh_lab[:, :, 0] = np.clip(enh_l - drift, 0, 255).astype(np.uint8)
        return cv2.cvtColor(enh_lab, cv2.COLOR_LAB2BGR)
    return enhanced_bgr


def _preserve_original_colors(
    enhanced_bgr: np.ndarray,
    ref_bgr: np.ndarray,
    *,
    clean_chroma_noise: bool = True,
    lock_exposure: bool = True,
) -> np.ndarray:
    """
    Mathematically lock the photo's EXACT original colors (LAB a/b channels) while keeping
    100% of the enhanced Luminance (L) HD detail clarity and grain removal!
    Optionally cleans only tiny high-frequency color speckles with zero hue/saturation drift.
    """
    eh, ew = enhanced_bgr.shape[:2]
    if ref_bgr.shape[:2] != (eh, ew):
        interp = cv2.INTER_AREA if ref_bgr.shape[1] > ew else cv2.INTER_LANCZOS4
        ref_matched = cv2.resize(ref_bgr, (ew, eh), interpolation=interp)
    else:
        ref_matched = ref_bgr

    ref_lab = cv2.cvtColor(ref_matched, cv2.COLOR_BGR2LAB)
    enh_lab = cv2.cvtColor(enhanced_bgr, cv2.COLOR_BGR2LAB)

    l_enh = enh_lab[:, :, 0].astype(np.float32)
    if lock_exposure:
        drift = float(np.mean(l_enh)) - float(np.mean(ref_lab[:, :, 0]))
        if abs(drift) > 0.20:
            l_enh = np.clip(l_enh - drift, 0, 255)
    l_out = l_enh.astype(np.uint8)

    a_ref = ref_lab[:, :, 1]
    b_ref = ref_lab[:, :, 2]

    if clean_chroma_noise:
        # Remove only ugly color speckles in LAB a/b without shifting local hue or saturation!
        max_d = max(eh, ew)
        sc = min(1.0, 1200.0 / float(max_d))
        cw, ch = max(16, int(ew * sc)), max(16, int(eh * sc))
        a_sm = cv2.resize(a_ref, (cw, ch), interpolation=cv2.INTER_AREA)
        b_sm = cv2.resize(b_ref, (cw, ch), interpolation=cv2.INTER_AREA)
        a_cl = cv2.resize(cv2.bilateralFilter(a_sm, d=7, sigmaColor=16, sigmaSpace=14), (ew, eh), interpolation=cv2.INTER_LINEAR)
        b_cl = cv2.resize(cv2.bilateralFilter(b_sm, d=7, sigmaColor=16, sigmaSpace=14), (ew, eh), interpolation=cv2.INTER_LINEAR)
        a_out = cv2.addWeighted(a_cl, 0.78, a_ref, 0.22, 0)
        b_out = cv2.addWeighted(b_cl, 0.78, b_ref, 0.22, 0)
    else:
        a_out = a_ref
        b_out = b_ref

    return cv2.cvtColor(cv2.merge([l_out, a_out, b_out]), cv2.COLOR_LAB2BGR)


def _soft_dynamic_range(bgr: np.ndarray, blend: float = 0.35) -> np.ndarray:
    """Gently removes flatness/haze by expanding luminance range without clipping highlights or crushing blacks."""
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    lo, hi = np.percentile(l, (0.8, 99.2))
    if hi - lo < 18 or (lo < 8 and hi > 246):
        return bgr
    stretched = np.clip((l.astype(np.float32) - lo) * (255.0 / (hi - lo)), 0, 255).astype(np.uint8)
    l_out = cv2.addWeighted(stretched, blend, l, 1.0 - blend, 0)
    return cv2.cvtColor(cv2.merge([l_out, a, b]), cv2.COLOR_LAB2BGR)


def _apply_vibrance(bgr: np.ndarray, amount: float) -> np.ndarray:
    """Perceptual vibrance: boosts muted colors more than already-saturated colors (skin-safe)."""
    if abs(amount) < 0.005:
        return bgr
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = cv2.split(hsv)
    s_norm = s / np.float32(255.0)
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
    gamma = max(0.45, 1.0 - 0.42 * lift)
    lifted = np.power(x, gamma)
    toe = np.where(x < 0.04, x * (lifted[10] / 0.04), lifted)
    y = x * (x ** 2) + toe * (1.0 - x ** 2)
    lut = np.clip(np.round(y * 255.0), 0, 255).astype(np.uint8)

    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    l_lifted = cv2.LUT(l, lut)
    return cv2.cvtColor(cv2.merge([l_lifted, a, b]), cv2.COLOR_LAB2BGR)


def _auto_white_balance_and_stretch(bgr: np.ndarray) -> np.ndarray:
    """Gently lift faded vintage prints without destroying warm sunsets/sunrises."""
    out = bgr.astype(np.float32)
    for c in range(3):
        lo, hi = np.percentile(out[:, :, c], (0.8, 99.2))
        if hi - lo > 16:
            out[:, :, c] = (out[:, :, c] - lo) * (255.0 / (hi - lo))
    stretched = np.clip(out, 0, 255).astype(np.uint8)
    # Blend 55% so natural warm/cool lighting never turns cold/green
    blended = cv2.addWeighted(stretched, 0.55, bgr, 0.45, 0)

    lab = cv2.cvtColor(blended, cv2.COLOR_BGR2LAB).astype(np.float32)
    avg_a = np.mean(lab[:, :, 1])
    avg_b = np.mean(lab[:, :, 2])
    lab[:, :, 1] = np.clip(lab[:, :, 1] - (avg_a - 128.0) * 0.22, 0, 255)
    lab[:, :, 2] = np.clip(lab[:, :, 2] - (avg_b - 128.0) * 0.22, 0, 255)
    return cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)


def _portrait_face_refine(bgr: np.ndarray) -> Tuple[np.ndarray, int]:
    """Detect faces and apply Wink-style soft skin polish + virtual fill-light + eye clarity."""
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    if not os.path.exists(cascade_path):
        return bgr, 0

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    h, w = bgr.shape[:2]
    scale = min(1.0, 900.0 / float(max(h, w)))
    small_gray = cv2.resize(gray, (int(w * scale), int(h * scale))) if scale < 1.0 else gray
    detector = cv2.CascadeClassifier(cascade_path)
    faces = detector.detectMultiScale(small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(36, 36))

    if len(faces) == 0:
        return bgr, 0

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

    smooth = cv2.bilateralFilter(bgr, d=9, sigmaColor=38, sigmaSpace=38)
    polished = cv2.addWeighted(smooth, 0.42, bgr, 0.58, 0)
    # Zero color tint — sharpen facial details (eyes/lashes) while keeping exact natural skin tone
    face_ready = _luma_unsharp(polished, amount=0.60, radius=1.1, threshold=5)

    blended = (face_ready.astype(np.float32) * mask_3 + bgr.astype(np.float32) * (1.0 - mask_3))
    return np.clip(blended, 0, 255).astype(np.uint8), len(faces)


def _apply_filmic_s_curve(bgr: np.ndarray, contrast: float = 0.22) -> np.ndarray:
    x = np.linspace(0.0, 1.0, 256, dtype=np.float32)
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
        out = _luma_unsharp(out, amount=(sharpness / 100.0) * 1.15, radius=1.2, threshold=2)
    elif sharpness < -2:
        sigma = abs(sharpness) / 50.0 * 1.2
        out = cv2.GaussianBlur(out, (0, 0), sigmaX=sigma)
    return out


def _looks_like_text_or_document(bgr: np.ndarray) -> bool:
    """Detect screenshots / posters / documents with lots of crisp fine text so AI never hallucinates garbled letters."""
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape[:2]
    # Check flat-color dominance (UI/document backgrounds have huge histogram peaks)
    hist = cv2.calcHist([gray], [0], None, [32], [0, 256]).flatten()
    top2_share = float(np.sort(hist)[-2:].sum()) / float(h * w)
    # Check crisp thin edge ratio (high-contrast text strokes)
    edges = cv2.Canny(gray, 100, 220)
    edge_ratio = float(np.mean(edges > 0))
    return top2_share > 0.42 and edge_ratio > 0.035


def _analyze_photo_scene(bgr: np.ndarray) -> Dict[str, Any]:
    """Automatically analyze a photo (lighting, faces, fade/cast, blur, text, size) like Wink's AI Auto."""
    h, w = bgr.shape[:2]
    max_dim = max(h, w)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)

    mean_luma = float(np.mean(l_ch))
    std_luma = float(np.std(l_ch))
    p5, p95 = np.percentile(l_ch, (5, 95))
    dyn_range = float(p95 - p5)
    dark_ratio = float(np.mean(l_ch < 55))
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    sat_p90 = float(np.percentile(hsv[:, :, 1], 90))

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    sc = min(1.0, 640.0 / float(max_dim))
    small_gray = cv2.resize(gray, (max(16, int(w * sc)), max(16, int(h * sc)))) if sc < 1.0 else gray
    lap_var = float(cv2.Laplacian(small_gray, cv2.CV_64F).var())

    faces_count = 0
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    if os.path.exists(cascade_path):
        detector = cv2.CascadeClassifier(cascade_path)
        faces = detector.detectMultiScale(small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(32, 32))
        faces_count = len(faces)

    # Auto mode NEVER changes colors or triggers Old Photo color shifts!
    # Only cleans grain, restores crisp HD details, and lifts truly pitch-black night scenes.
    is_dark = mean_luma < 52.0 or dark_ratio > 0.65
    is_blurry = lap_var < 140.0
    is_low_res = max_dim <= 1200
    has_dense_text = _looks_like_text_or_document(bgr)

    reasons = []
    if is_dark:
        chosen_mode = "night"
        reasons.append("Cleaned low-light grain & lifted dark shadows")
    elif faces_count > 0:
        chosen_mode = "portrait"
        reasons.append(f"Clarified portrait details & grain ({faces_count} face{'s' if faces_count > 1 else ''})")
    else:
        chosen_mode = "ai_uhd"
        if has_dense_text:
            reasons.append("Clarified crisp text & details (original colors)")
        else:
            reasons.append("Clarified HD details & removed grain" if is_blurry else "Enhanced HD clarity & removed grain")

    if faces_count > 0 and chosen_mode != "portrait":
        reasons.append("Refined face clarity")

    # Only auto-upscale genuinely small images (<=1200px); keep HD/12MP photos at full crisp native resolution!
    auto_scale = 2 if is_low_res else 1
    if auto_scale > 1:
        reasons.append("Upscaled 2× HD")

    return {
        "chosen_mode": chosen_mode,
        "has_faces": faces_count > 0,
        "has_dense_text": has_dense_text,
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
    Full Wink-inspired photo enhancement pipeline (Zero-Downscale Guarantee!):
    - Smart Auto-Detect scene analysis (default 'auto' mode — true 1-click!)
    - Low-res photos (<=1400px, non-text): Real-ESRGAN Vulkan GPU Neural Super-Resolution at 100% native pixels
    - High-res photos (>1400px, e.g., iPhone 11 12MP or HD screenshots): Full-Resolution Multi-Scale Clarity,
      Dynamic Range, Face Fill-Light & Color Restoration — NEVER shrinks real pixels or garbles small text!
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
    dped_variant = str(settings.get("dped_variant", "sony"))

    manual_sharpness = float(settings.get("sharpness", 0))
    manual_denoise = float(settings.get("denoise", 0))
    manual_brightness = float(settings.get("brightness", 0))
    manual_vibrance = float(settings.get("vibrance", 0))

    report(6, "Analyzing your photo...")
    orig_bgr, alpha = _load_bgr_oriented(input_path)
    orig_h, orig_w = orig_bgr.shape[:2]
    max_dim = max(orig_h, orig_w)

    auto_summary: Optional[str] = None
    extra_face_refine = False
    has_dense_text = _looks_like_text_or_document(orig_bgr)

    if requested_mode == "auto":
        analysis = _analyze_photo_scene(orig_bgr)
        mode = analysis["chosen_mode"]
        extra_face_refine = bool(analysis["has_faces"] and mode != "portrait")
        has_dense_text = bool(analysis["has_dense_text"])
        scale = int(scale_setting) if scale_setting is not None else int(analysis["auto_scale"])
        auto_summary = analysis["summary"]
        report(14, f"AI Auto: {auto_summary}")
    else:
        mode = requested_mode
        # Default to native 1x for already high-res photos unless user explicitly asked for 2x/4x
        scale = int(scale_setting) if scale_setting is not None else (2 if max_dim <= 1200 else 1)

    scale = max(1, min(4, scale))

    work = orig_bgr.copy()
    engine_tags = []

    # Pre-clean heavy noise in Night / Denoise / Old Restore modes using our shadow-aware 4K denoiser
    if mode == "night":
        report(22, "Cleaning low-light sensor grain")
        work = _smart_pro_denoise(work, strength=1.25)
        report(32, "Lifting dark shadows cleanly")
        work = _apply_night_curve(work, lift=0.82)
    elif mode == "old_restore":
        report(22, "Cleaning grain & gently restoring faded tones")
        work = _smart_pro_denoise(work, strength=1.05)
        work = _auto_white_balance_and_stretch(work)
    elif mode == "denoise":
        report(25, "Scrubbing grain while protecting crisp edges")
        work = _smart_pro_denoise(work, strength=1.35)

    # Neural Super-Resolution via Real-ESRGAN Vulkan GPU:
    # ONLY run on low/medium-res photos (<=1400px) and skip dense-text documents so small text is NEVER distorted!
    ai_ran = False
    should_run_ai = (
        use_ai
        and has_realesrgan()
        and max_dim <= 1400
        and not has_dense_text
        and (scale > 1 or mode in ("ai_uhd", "old_restore", "portrait"))
    )
    if should_run_ai:
        report(38, "Running Real-ESRGAN GPU neural restoration")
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
            used_model = "realesr-animevideov3" if (max_dim > 850 and ai_model == "realesrgan-x4plus") else ai_model
            engine_tags.append(f"Real-ESRGAN Vulkan ({used_model})")

    if not ai_ran:
        # Full-Resolution Native Path (preserves 100% of original pixels & small letters!)
        desired_w = int(round(orig_w * scale))
        desired_h = int(round(orig_h * scale))
        # Never shrink an original HD/12MP photo below its own native resolution!
        max_cap = max(3840, max_dim)
        if max(desired_w, desired_h) > max_cap:
            cap_ratio = max_cap / float(max(desired_w, desired_h))
            desired_w = int(round(desired_w * cap_ratio))
            desired_h = int(round(desired_h * cap_ratio))
        if desired_w != work.shape[1] or desired_h != work.shape[0]:
            report(52, f"Upscaling cleanly ({desired_w}×{desired_h})")
            work = cv2.resize(work, (desired_w, desired_h), interpolation=cv2.INTER_LANCZOS4)
        engine_tags.append("Full-Res Native Clarity Engine (Text-Safe)")

    report(70, "Enhancing sharpness, lighting & color")
    faces_detected = 0

    if mode == "dped":
        # Official aiff22/DPED DSLR-Quality Photo Enhancement (Smartphone -> Canon 70D DSLR!)
        # 1) Clean sensor/JPEG noise cleanly first so DPED CNN never amplifies grain
        clean_base = _smart_pro_denoise(work, strength=0.95, detail_level=0.35)
        dped_out = run_dped_cnn(
            clean_base,
            variant=dped_variant,
            preserve_colors=False,
            color_blend=0.85,
            on_progress=on_progress,
        )
        if dped_out is not None:
            # Blend 82% DPED DSLR with clean full-res base for rich, natural Canon 70D look (never overcooked!)
            work = cv2.addWeighted(dped_out, 0.82, clean_base, 0.18, 0)
            ai_ran = True
            v_label = "iPhone→DSLR" if dped_variant == "iphone" else "Sony→DSLR"
            engine_tags = [f"DPED ResNet CNN ({v_label}) + 4K Detail Transfer"]
        else:
            work = _smart_pro_denoise(work, strength=1.0, detail_level=1.0)
    elif mode == "ai_uhd":
        if has_dense_text:
            work = _silky_edge_polish(work, smooth_mix=0.25)
            work = _edge_aware_detail_boost(work, detail_mix=0.26, texture_gain=0.38, preserve_brightness=True)
            work = _preserve_original_colors(work, orig_bgr, clean_chroma_noise=True, lock_exposure=True)
        else:
            # 1) Universal noise-adaptive full-res clean & optical clarity
            if not ai_ran:
                work = _smart_pro_denoise(work, strength=1.05, detail_level=0.95)
                # 2) Subtle DPED neural DSLR micro-tone & clarity refinement (with 100% original color lock!)
                if use_ai and has_dped(dped_variant):
                    dped_luma = run_dped_cnn(
                        work,
                        variant=dped_variant,
                        preserve_colors=True,
                        max_side=640,
                        on_progress=on_progress,
                    )
                    if dped_luma is not None:
                        # Blend 42% DPED DSLR luminance depth + lock exact original colors & exposure!
                        work = cv2.addWeighted(dped_luma, 0.42, work, 0.58, 0)
                        work = _preserve_original_colors(work, orig_bgr, clean_chroma_noise=True, lock_exposure=True)
                        ai_ran = True
                        engine_tags.append("DPED Neural DSLR Clarity")
            else:
                work = _smart_pro_denoise(work, strength=0.65, detail_level=0.45)
                work = _preserve_original_colors(work, orig_bgr, clean_chroma_noise=True, lock_exposure=True)
    elif mode == "portrait":
        if not ai_ran:
            work = _smart_pro_denoise(work, strength=1.05, detail_level=0.80)
        work, faces_detected = _portrait_face_refine(work)
        work = _preserve_original_colors(work, orig_bgr, clean_chroma_noise=True, lock_exposure=True)
        if faces_detected > 0:
            engine_tags.append(f"Face Refine ({faces_detected} face{'s' if faces_detected > 1 else ''})")
    elif mode == "night":
        work = _smart_pro_denoise(work, strength=0.75, detail_level=0.75)
        work = _preserve_original_colors(work, orig_bgr, clean_chroma_noise=True, lock_exposure=False)
    elif mode == "old_restore":
        work = _apply_clahe_lab(work, clip_limit=1.5, grid=8)
        work = _edge_aware_detail_boost(
            work,
            detail_mix=0.24 if not ai_ran else 0.14,
            texture_gain=0.26 if not ai_ran else 0.16,
            preserve_brightness=False,
        )
        work = _apply_vibrance(work, 0.18)
    elif mode == "denoise":
        work = _smart_pro_denoise(work, strength=1.35, detail_level=0.65)
    elif mode == "color":
        if not ai_ran:
            work = _smart_pro_denoise(work, strength=0.95, detail_level=0.85)
        work = _apply_filmic_s_curve(work, contrast=0.16)
        work = _apply_vibrance(work, 0.30)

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
    report(90, f"Finishing ({int(strength)}% strength)")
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
