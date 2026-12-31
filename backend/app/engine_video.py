from __future__ import annotations

import json
import os
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from .engine_photo import REALESRGAN_BIN, REALESRGAN_MODELS, _analyze_photo_scene, has_realesrgan
import cv2

ProgressCallback = Callable[[int, str], None]


def probe_video(path: Path) -> Dict[str, Any]:
    cmd = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        str(path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        return {"width": 0, "height": 0, "duration": 0.0, "fps": 30.0, "has_audio": False}

    info = json.loads(proc.stdout)
    vstream = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), None)
    astream = next((s for s in info.get("streams", []) if s.get("codec_type") == "audio"), None)

    width = int(vstream.get("width", 0)) if vstream else 0
    height = int(vstream.get("height", 0)) if vstream else 0

    # Respect rotation metadata on iPhone videos
    rotation = 0
    if vstream:
        for sd in vstream.get("side_data_list", []):
            if "rotation" in sd:
                rotation = int(sd["rotation"])
        if rotation == 0 and "tags" in vstream and "rotate" in vstream["tags"]:
            try:
                rotation = int(vstream["tags"]["rotate"])
            except Exception:
                pass
    if abs(rotation) in (90, 270):
        width, height = height, width

    fps = 30.0
    if vstream:
        r_frame = vstream.get("avg_frame_rate") or vstream.get("r_frame_rate") or "30/1"
        try:
            num, den = r_frame.split("/")
            if float(den) > 0:
                fps = round(float(num) / float(den), 3)
        except Exception:
            fps = 30.0

    duration = 0.0
    try:
        duration = float(info.get("format", {}).get("duration") or (vstream.get("duration") if vstream else 0) or 0)
    except Exception:
        duration = 0.0

    return {
        "width": width,
        "height": height,
        "duration": round(duration, 2),
        "fps": fps,
        "has_audio": astream is not None,
        "file_size": path.stat().st_size if path.exists() else 0,
    }


def _compute_scale_filter(width: int, height: int, resolution: str) -> Optional[str]:
    """Compute Lanczos scale filter preserving orientation (works for vertical iPhone 9:16 videos!)."""
    targets = {
        "original": None,
        "1080p": 1080,
        "2k": 1440,
        "4k": 2160,
    }
    short_target = targets.get(resolution)
    if not short_target or width <= 0 or height <= 0:
        return None

    short_side = min(width, height)
    # Don't downscale if already >= target
    if short_side >= short_target:
        return None

    if width >= height:
        # Landscape: height is short side
        return f"scale=-2:{short_target}:flags=lanczos+accurate_rnd+full_chroma_int"
    # Portrait (iPhone vertical video): width is short side
    return f"scale={short_target}:-2:flags=lanczos+accurate_rnd+full_chroma_int"


def _build_vf_chain(
    *,
    mode: str,
    strength: float,
    resolution: str,
    width: int,
    height: int,
    fps_boost: bool,
    sharpness: float,
    denoise: float,
    brightness: float,
    vibrance: float,
    skip_scale: bool = False,
) -> List[str]:
    """Build a calibrated FFmpeg 8.0 restoration filtergraph."""
    s = max(0.0, min(1.0, strength / 100.0))
    filters: List[str] = []

    # 1. De-block & temporal denoising (clean compression & sensor grain across frames)
    if mode in ("ai_uhd", "old_restore", "denoise"):
        filters.append("deblock=filter=weak:block=4")

    if mode == "denoise":
        luma_sp = round(2.5 + 4.5 * s, 2)
        luma_tmp = round(3.5 + 5.5 * s, 2)
        filters.append(f"hqdn3d={luma_sp}:{round(luma_sp*0.75,2)}:{luma_tmp}:{round(luma_tmp*0.75,2)}")
    elif mode == "night":
        luma_sp = round(2.0 + 3.2 * s, 2)
        luma_tmp = round(3.0 + 4.5 * s, 2)
        filters.append(f"hqdn3d={luma_sp}:{round(luma_sp*0.8,2)}:{luma_tmp}:{round(luma_tmp*0.8,2)}")
    elif mode in ("ai_uhd", "old_restore"):
        luma_sp = round(1.2 + 1.8 * s, 2)
        luma_tmp = round(2.0 + 2.5 * s, 2)
        filters.append(f"hqdn3d={luma_sp}:{round(luma_sp*0.75,2)}:{luma_tmp}:{round(luma_tmp*0.75,2)}")
    elif mode == "portrait":
        luma_sp = round(1.6 + 2.2 * s, 2)
        luma_tmp = round(2.2 + 2.8 * s, 2)
        filters.append(f"hqdn3d={luma_sp}:{round(luma_sp*0.7,2)}:{luma_tmp}:{round(luma_tmp*0.7,2)}")

    if denoise > 5:
        extra = round((denoise / 100.0) * 5.0, 2)
        filters.append(f"hqdn3d={extra}:{round(extra*0.8,2)}:{round(extra*1.3,2)}:{round(extra*1.0,2)}")

    # 2. Resolution upscaling (Lanczos high-precision)
    if not skip_scale:
        scale_f = _compute_scale_filter(width, height, resolution)
        if scale_f:
            filters.append(scale_f)

    # 3. Tone, Lighting & Color Restoration (Mode-specific)
    if mode == "night":
        # Lift dark shadows strongly while protecting highlights
        p15 = round(0.15 + 0.14 * s, 3)
        p45 = round(0.45 + 0.14 * s, 3)
        p80 = round(0.80 + 0.06 * s, 3)
        filters.append(f"curves=master='0/0 0.03/0.04 0.15/{p15} 0.45/{p45} 0.80/{p80} 1/1'")
        sat = round(1.0 + 0.18 * s, 3)
        con = round(1.0 + 0.08 * s, 3)
        filters.append(f"eq=contrast={con}:saturation={sat}")
        filters.append(f"vibrance=intensity={round(0.16 * s, 3)}")
    elif mode == "portrait":
        # Warm healthy fill-light lift + soft highlight roll-off
        p25 = round(0.25 + 0.06 * s, 3)
        p55 = round(0.55 + 0.05 * s, 3)
        filters.append(f"curves=master='0/0 0.25/{p25} 0.55/{p55} 1/1'")
        rm = round(0.035 * s, 3)
        bm = round(-0.025 * s, 3)
        filters.append(f"colorbalance=rm={rm}:bm={bm}")
        filters.append(f"vibrance=intensity={round(0.14 * s, 3)}")
    elif mode == "old_restore":
        # Restore faded blacks/whites & bring back vintage colors
        lo = round(0.03 * s, 3)
        hi = round(1.0 - 0.03 * s, 3)
        filters.append(f"curves=master='0/0 {lo}/0.01 0.5/0.52 {hi}/0.99 1/1'")
        filters.append(f"eq=contrast={round(1.0 + 0.15 * s, 3)}:saturation={round(1.0 + 0.24 * s, 3)}")
        filters.append(f"vibrance=intensity={round(0.24 * s, 3)}")
        filters.append("gradfun=strength=1.2:radius=16")
    elif mode == "color":
        # Cinematic S-curve + vivid vibrance
        p25 = round(0.25 - 0.045 * s, 3)
        p75 = round(0.75 + 0.045 * s, 3)
        filters.append(f"curves=master='0/0 0.25/{p25} 0.5/0.5 0.75/{p75} 1/1'")
        filters.append(f"eq=contrast={round(1.0 + 0.14 * s, 3)}:saturation={round(1.0 + 0.26 * s, 3)}")
        filters.append(f"vibrance=intensity={round(0.36 * s, 3)}")
    elif mode == "ai_uhd":
        # Balanced HD clarity pop
        p25 = round(0.25 - 0.022 * s, 3)
        p75 = round(0.75 + 0.025 * s, 3)
        filters.append(f"curves=master='0/0 0.25/{p25} 0.5/0.51 0.75/{p75} 1/1'")
        filters.append(f"eq=contrast={round(1.0 + 0.09 * s, 3)}:saturation={round(1.0 + 0.12 * s, 3)}")
        filters.append(f"vibrance=intensity={round(0.14 * s, 3)}")

    # Manual brightness & vibrance overrides
    if abs(brightness) > 1 or abs(vibrance) > 1:
        b_val = round(brightness / 100.0 * 0.28, 3)
        s_val = round(1.0 + (vibrance / 100.0) * 0.45, 3)
        filters.append(f"eq=brightness={b_val}:saturation={max(0.1, s_val)}")
        if vibrance > 5:
            filters.append(f"vibrance=intensity={round((vibrance / 100.0) * 0.4, 3)}")

    # 4. AMD FidelityFX Contrast Adaptive Sharpening (CAS) — crisp detail without ugly haloing!
    cas_base = {
        "ai_uhd": 0.68,
        "portrait": 0.48,
        "night": 0.52,
        "old_restore": 0.62,
        "denoise": 0.55,
        "color": 0.50,
    }.get(mode, 0.55)
    cas_strength = cas_base * s + (sharpness / 100.0) * 0.35
    cas_strength = max(0.0, min(0.95, round(cas_strength, 3)))
    if cas_strength > 0.04:
        filters.append(f"cas=strength={cas_strength}")

    # Subtle micro-unsharp for extra crispness on UHD/Old Restore
    if mode in ("ai_uhd", "old_restore") and s >= 0.4 and sharpness >= 0:
        amt = round(0.45 * s + (sharpness / 100.0) * 0.4, 2)
        filters.append(f"unsharp=lx=5:ly=5:la={min(1.4, amt)}:cx=3:cy=3:ca=0.0")

    # 5. Optional 60fps Motion Interpolation
    if fps_boost:
        filters.append("minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1")

    # Ensure even dimensions for H.264 yuv420p
    filters.append("scale=trunc(iw/2)*2:trunc(ih/2)*2")
    return filters


def _run_ffmpeg_with_progress(
    cmd: List[str],
    total_duration: float,
    on_progress: Optional[ProgressCallback],
    pct_start: int,
    pct_end: int,
    stage: str,
) -> None:
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )
    stderr_lines: List[str] = []

    def _drain_stderr() -> None:
        if proc.stderr:
            for line in proc.stderr:
                stderr_lines.append(line)

    t = threading.Thread(target=_drain_stderr, daemon=True)
    t.start()

    if proc.stdout:
        for line in proc.stdout:
            line = line.strip()
            if line.startswith("out_time_us=") and total_duration > 0:
                try:
                    us = int(line.split("=", 1)[1])
                    frac = max(0.0, min(1.0, (us / 1_000_000.0) / total_duration))
                    pct = int(pct_start + frac * (pct_end - pct_start))
                    if on_progress:
                        on_progress(pct, stage)
                except Exception:
                    pass

    proc.wait()
    t.join(timeout=2)
    if proc.returncode != 0:
        err_tail = "".join(stderr_lines[-12:])
        raise RuntimeError(f"FFmpeg enhancement failed: {err_tail}")


def _analyze_video_scene(input_path: Path, meta: Dict[str, Any]) -> Dict[str, Any]:
    """Sample a representative frame to auto-detect lighting, faces, and fade for 1-click Auto video enhancement."""
    width = meta.get("width", 0)
    height = meta.get("height", 0)
    duration = meta.get("duration", 0.0)
    seek_sec = min(max(0.0, duration * 0.25), max(0.0, duration - 0.2))

    chosen_mode = "ai_uhd"
    reasons = ["Sharpened details & removed compression blocks"]

    with tempfile.TemporaryDirectory(prefix="eyesthetic_probe_") as tmpdir:
        sample_img = Path(tmpdir) / "sample.jpg"
        cmd = [
            "ffmpeg", "-y",
            "-ss", f"{seek_sec:.2f}",
            "-i", str(input_path),
            "-frames:v", "1",
            "-qscale:v", "3",
            str(sample_img),
        ]
        subprocess.run(cmd, capture_output=True, check=False)
        if sample_img.exists():
            bgr = cv2.imread(str(sample_img))
            if bgr is not None:
                a = _analyze_photo_scene(bgr)
                chosen_mode = a["chosen_mode"]
                # Drop photo-specific "Upscaled 2x HD" suffix for video
                parts = [p for p in a["summary"].split(" · ") if "2×" not in p]
                if parts:
                    reasons = parts

    short_side = min(width, height) if width and height else 720
    auto_res = "1080p" if short_side < 1080 else "original"
    if auto_res == "1080p":
        reasons.append("Upscaled to 1080p HD")

    return {
        "chosen_mode": chosen_mode,
        "auto_resolution": auto_res,
        "summary": " · ".join(reasons),
    }


def enhance_video(
    input_path: Path,
    output_path: Path,
    settings: Dict[str, Any],
    on_progress: Optional[ProgressCallback] = None,
) -> Dict[str, Any]:
    """
    Full Wink-inspired Video Enhancement Engine:
    - Smart Auto-Detect scene analysis (default 'auto' mode — true 1-click!)
    - Fast Pro FFmpeg 8.0 pipeline (Deblock + Temporal Denoise + Lanczos Upscale + AMD CAS + Mode Curves/Color + Optional 60fps)
    - Optional Real-ESRGAN Vulkan GPU Neural Video Upscale (realesr-animevideov3 on GPU0 for short clips <= 15s)
    """
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    report(4, "Analyzing your video...")
    meta = probe_video(input_path)
    width = meta["width"]
    height = meta["height"]
    duration = meta["duration"]
    fps = meta["fps"] or 30.0

    requested_mode = str(settings.get("mode", "auto"))
    res_setting = settings.get("resolution", None)
    strength = float(settings.get("strength", 85))
    fps_boost = bool(settings.get("fps_boost", False))
    use_ai_video = bool(settings.get("use_ai_upscale", False))

    auto_summary: Optional[str] = None
    if requested_mode == "auto":
        analysis = _analyze_video_scene(input_path, meta)
        mode = analysis["chosen_mode"]
        resolution = str(res_setting) if res_setting else analysis["auto_resolution"]
        auto_summary = analysis["summary"]
        report(9, f"AI Auto: {auto_summary}")
    else:
        mode = requested_mode
        resolution = str(res_setting) if res_setting else "1080p"

    sharpness = float(settings.get("sharpness", 0))
    denoise = float(settings.get("denoise", 0))
    brightness = float(settings.get("brightness", 0))
    vibrance = float(settings.get("vibrance", 0))

    # Optional Neural Video Super-Resolution on Intel HD 620 Vulkan GPU (for short clips <= 15s)
    ai_video_ran = False
    if use_ai_video and has_realesrgan() and duration > 0 and duration <= 15.5:
        ai_video_ran = _enhance_video_with_realesrgan(
            input_path=input_path,
            output_path=output_path,
            meta=meta,
            mode=mode,
            strength=strength,
            resolution=resolution,
            fps_boost=fps_boost,
            sharpness=sharpness,
            denoise=denoise,
            brightness=brightness,
            vibrance=vibrance,
            on_progress=on_progress,
        )

    if not ai_video_ran:
        vf_filters = _build_vf_chain(
            mode=mode,
            strength=strength,
            resolution=resolution,
            width=width,
            height=height,
            fps_boost=fps_boost,
            sharpness=sharpness,
            denoise=denoise,
            brightness=brightness,
            vibrance=vibrance,
            skip_scale=False,
        )
        vf_str = ",".join(vf_filters)

        stage_label = (
            "Enhancing video + generating 60fps motion frames"
            if fps_boost
            else f"Enhancing video ({mode.replace('_', ' ').title()} · {resolution.upper()})"
        )
        report(10, stage_label)

        cmd = [
            "ffmpeg",
            "-y",
            "-i", str(input_path),
            "-vf", vf_str,
            "-map", "0:v:0",
            "-map", "0:a?",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "18",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            "-progress", "pipe:1",
            "-nostats",
            str(output_path),
        ]
        _run_ffmpeg_with_progress(cmd, duration, on_progress, 10, 96, stage_label)

    report(98, "Verifying enhanced output video")
    out_meta = probe_video(output_path)
    report(100, "Done")

    engine_desc = (
        "Real-ESRGAN Vulkan GPU (realesr-animevideov3) + FFmpeg Pro Grade"
        if ai_video_ran
        else "FFmpeg 8.0 Pro Pipeline (Temporal Denoise + Lanczos + AMD CAS)"
    )
    if fps_boost:
        engine_desc += " + 60fps Motion Interpolation"

    return {
        "width": out_meta["width"],
        "height": out_meta["height"],
        "original_width": width,
        "original_height": height,
        "duration": out_meta["duration"],
        "fps": out_meta["fps"],
        "file_size": output_path.stat().st_size,
        "ai_accelerated": ai_video_ran,
        "detected_mode": mode,
        "auto_summary": auto_summary,
        "engine_used": engine_desc,
    }


def _enhance_video_with_realesrgan(
    *,
    input_path: Path,
    output_path: Path,
    meta: Dict[str, Any],
    mode: str,
    strength: float,
    resolution: str,
    fps_boost: bool,
    sharpness: float,
    denoise: float,
    brightness: float,
    vibrance: float,
    on_progress: Optional[ProgressCallback],
) -> bool:
    """Extract frames, run GPU batch Real-ESRGAN (realesr-animevideov3 2x), and re-encode with audio."""
    def report(pct: int, stage: str) -> None:
        if on_progress:
            on_progress(pct, stage)

    fps = meta["fps"] or 30.0
    width = meta["width"]
    height = meta["height"]

    with tempfile.TemporaryDirectory(prefix="eyesthetic_vid_ai_") as tmpdir:
        in_dir = Path(tmpdir) / "in_frames"
        out_dir = Path(tmpdir) / "out_frames"
        in_dir.mkdir()
        out_dir.mkdir()

        report(8, "Extracting frames for Neural GPU Upscale")
        # Cap frame input short side at 720p so 2x neural upscale yields crisp 1080p-1440p quickly
        pre_scale = ""
        if min(width, height) > 720:
            pre_scale = "scale=-2:720" if width >= height else "scale=720:-2"

        extract_cmd = ["ffmpeg", "-y", "-i", str(input_path)]
        if pre_scale:
            extract_cmd += ["-vf", pre_scale]
        extract_cmd += ["-qscale:v", "2", str(in_dir / "frame_%06d.jpg")]

        res = subprocess.run(extract_cmd, capture_output=True, text=True, check=False)
        if res.returncode != 0:
            return False

        total_frames = len(list(in_dir.glob("*.jpg")))
        if total_frames == 0:
            return False

        report(15, f"Running Real-ESRGAN Vulkan GPU on {total_frames} frames")
        ai_cmd = [
            str(REALESRGAN_BIN),
            "-i", str(in_dir),
            "-o", str(out_dir),
            "-n", "realesr-animevideov3",
            "-s", "2",
            "-m", str(REALESRGAN_MODELS),
            "-g", "0",
            "-t", "128",
            "-f", "jpg",
        ]
        ai_proc = subprocess.Popen(ai_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

        while ai_proc.poll() is None:
            done_frames = len(list(out_dir.glob("*.jpg")))
            frac = min(1.0, done_frames / float(total_frames))
            pct = int(15 + frac * 68)
            report(pct, f"AI Neural Upscaling frames ({done_frames}/{total_frames})")
            time.sleep(0.5)

        if ai_proc.returncode != 0 or len(list(out_dir.glob("*.jpg"))) < max(1, int(total_frames * 0.9)):
            return False

        report(85, "Applying color/tone finishing & encoding MP4 with audio")
        vf_filters = _build_vf_chain(
            mode=mode,
            strength=strength,
            resolution=resolution,
            width=width * 2,
            height=height * 2,
            fps_boost=fps_boost,
            sharpness=sharpness,
            denoise=denoise,
            brightness=brightness,
            vibrance=vibrance,
            skip_scale=False,
        )
        encode_cmd = [
            "ffmpeg",
            "-y",
            "-framerate", str(fps),
            "-i", str(out_dir / "frame_%06d.jpg"),
            "-i", str(input_path),
            "-vf", ",".join(vf_filters),
            "-map", "0:v:0",
            "-map", "1:a?",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "18",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-shortest",
            "-movflags", "+faststart",
            "-progress", "pipe:1",
            "-nostats",
            str(output_path),
        ]
        _run_ffmpeg_with_progress(
            encode_cmd,
            meta["duration"],
            on_progress,
            85,
            97,
            "Encoding final Neural AI video",
        )
        return True
