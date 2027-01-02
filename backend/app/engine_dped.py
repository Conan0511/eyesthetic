from __future__ import annotations

import threading
from pathlib import Path
from typing import Any, Callable, Dict, Optional

import cv2
import numpy as np

ProgressCallback = Callable[[int, str], None]

BASE_DIR = Path(__file__).resolve().parent.parent
DPED_MODELS_DIR = BASE_DIR / "models_dped"

_SESSION_LOCK = threading.Lock()
_SESSIONS: Dict[str, Any] = {}


def _model_file(variant: str = "sony") -> Path:
    v = "iphone" if str(variant).lower() == "iphone" else "sony"
    return DPED_MODELS_DIR / f"dped_{v}.onnx"


def has_dped(variant: str = "sony") -> bool:
    try:
        import onnxruntime  # noqa: F401
    except Exception:
        return False
    return _model_file(variant).exists() or _model_file("iphone").exists()


def _get_session(variant: str = "sony") -> Any:
    v = "iphone" if str(variant).lower() == "iphone" else "sony"
    path = _model_file(v)
    if not path.exists():
        path = _model_file("sony" if v == "iphone" else "iphone")
    if not path.exists():
        return None

    key = path.name
    with _SESSION_LOCK:
        if key in _SESSIONS:
            return _SESSIONS[key]
        import onnxruntime as ort

        avail = ort.get_available_providers()
        providers = ["CUDAExecutionProvider", "CPUExecutionProvider"] if "CUDAExecutionProvider" in avail else ["CPUExecutionProvider"]
        opts = ort.SessionOptions()
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess = ort.InferenceSession(str(path), sess_options=opts, providers=providers)
        _SESSIONS[key] = sess
        return sess


def run_dped_cnn(
    bgr: np.ndarray,
    *,
    variant: str = "sony",
    preserve_colors: bool = False,
    color_blend: float = 1.0,
    max_side: int = 896,
    on_progress: Optional[ProgressCallback] = None,
) -> Optional[np.ndarray]:
    """
    Run the official aiff22/DPED 12-layer ResNet CNN (Smartphone -> Canon 70D DSLR) via ONNX Runtime!
    - Runs full-frame at `max_side` (keeps DPED's global InstanceNorm 100% consistent with zero tile seams!)
    - Reconstructs full 12MP/4K native resolution via high-frequency detail transfer so small text,
      hair strands, wood grain, and cloud wisps stay razor sharp!
    - Supports `preserve_colors=True` (applies DPED's DSLR luminance/contrast/detail while locking
      original colors) or `color_blend` (0.0..1.0) for smooth DSLR color adoption.
    """
    sess = _get_session(variant)
    if sess is None:
        return None

    h, w = bgr.shape[:2]
    providers = sess.get_providers()
    effective_max = 1440 if "CUDAExecutionProvider" in providers else max_side

    if on_progress:
        label = "DPED iPhone→DSLR" if variant == "iphone" else "DPED Sony→DSLR"
        on_progress(45, f"Running {label} Neural Network")

    sc = min(1.0, float(effective_max) / float(max(h, w)))
    nw = max(32, int(round(w * sc)))
    nh = max(32, int(round(h * sc)))
    small_bgr = cv2.resize(bgr, (nw, nh), interpolation=cv2.INTER_AREA) if sc < 1.0 else bgr

    rgb = cv2.cvtColor(small_bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    inp = np.transpose(rgb, (2, 0, 1))[None, ...]

    out = sess.run(None, {"input": inp})[0][0]
    out_rgb = np.clip(np.transpose(out, (1, 2, 0)) * 255.0, 0.0, 255.0).astype(np.uint8)
    out_bgr_sm = cv2.cvtColor(out_rgb, cv2.COLOR_RGB2BGR)

    if sc < 0.999:
        # Full-Resolution Guided Detail Transfer:
        # Upsamples DPED's DSLR base smoothly and restores native 4K micro-details cleanly!
        up_dped = cv2.resize(out_bgr_sm, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        up_base = cv2.resize(small_bgr, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        hf = bgr.astype(np.float32) - up_base
        dped_full = np.clip(up_dped + hf * 0.88, 0.0, 255.0).astype(np.uint8)
    else:
        dped_full = out_bgr_sm

    if preserve_colors or color_blend < 0.99:
        orig_lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
        dped_lab = cv2.cvtColor(dped_full, cv2.COLOR_BGR2LAB).astype(np.float32)
        cb = 0.0 if preserve_colors else float(np.clip(color_blend, 0.0, 1.0))
        a_out = np.clip(dped_lab[:, :, 1] * cb + orig_lab[:, :, 1] * (1.0 - cb), 0, 255).astype(np.uint8)
        b_out = np.clip(dped_lab[:, :, 2] * cb + orig_lab[:, :, 2] * (1.0 - cb), 0, 255).astype(np.uint8)
        l_out = np.clip(dped_lab[:, :, 0], 0, 255).astype(np.uint8)
        return cv2.cvtColor(cv2.merge([l_out, a_out, b_out]), cv2.COLOR_LAB2BGR)

    return dped_full
