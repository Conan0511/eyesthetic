#!/usr/bin/env python3
"""
Convert official aiff22/DPED TensorFlow checkpoints (iphone_orig, sony_orig, blackberry_orig)
into standard ONNX models (dped_*.onnx) with zero TensorFlow dependency.
"""
from __future__ import annotations

import struct
from pathlib import Path
from typing import Dict, Tuple

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper


def _read_varint(buf: bytes, pos: int) -> Tuple[int, int]:
    res, shift = 0, 0
    while True:
        b = buf[pos]
        pos += 1
        res |= (b & 0x7F) << shift
        if not (b & 0x80):
            return res, pos
        shift += 7


def _snappy_decompress(src: bytes) -> bytes:
    pos = 0
    uncomp_len, pos = _read_varint(src, pos)
    out = bytearray()
    while pos < len(src):
        tag = src[pos]
        pos += 1
        ttype = tag & 0x03
        if ttype == 0:
            length = (tag >> 2) + 1
            if length > 60:
                extra = length - 60
                length = int.from_bytes(src[pos : pos + extra], "little") + 1
                pos += extra
            out.extend(src[pos : pos + length])
            pos += length
        else:
            if ttype == 1:
                length = ((tag >> 2) & 0x07) + 4
                offset = ((tag & 0xE0) << 3) | src[pos]
                pos += 1
            elif ttype == 2:
                length = (tag >> 2) + 1
                offset = int.from_bytes(src[pos : pos + 2], "little")
                pos += 2
            else:
                length = (tag >> 2) + 1
                offset = int.from_bytes(src[pos : pos + 4], "little")
                pos += 4
            for _ in range(length):
                out.append(out[-offset])
    if len(out) != uncomp_len:
        raise ValueError(f"Snappy length mismatch: {len(out)} != {uncomp_len}")
    return bytes(out)


def _read_block(raw: bytes, offset: int, size: int):
    block = raw[offset : offset + size]
    comp_type = raw[offset + size]
    if comp_type == 1:
        block = _snappy_decompress(block)
    num_restarts = struct.unpack("<I", block[-4:])[0]
    end = len(block) - 4 - 4 * num_restarts
    pos = 0
    prev_key = b""
    entries = []
    while pos < end:
        shared, pos = _read_varint(block, pos)
        unshared, pos = _read_varint(block, pos)
        val_len, pos = _read_varint(block, pos)
        key = prev_key[:shared] + block[pos : pos + unshared]
        pos += unshared
        val = block[pos : pos + val_len]
        pos += val_len
        prev_key = key
        entries.append((key, val))
    return entries


def _parse_bundle_entry(val: bytes) -> Tuple[int, Tuple[int, ...], int, int]:
    pos = 0
    dtype, shape, offset, size = 1, [], 0, 0
    while pos < len(val):
        tag, pos = _read_varint(val, pos)
        field, wire = tag >> 3, tag & 7
        if wire == 0:
            v, pos = _read_varint(val, pos)
            if field == 1:
                dtype = v
            elif field == 4:
                offset = v
            elif field == 5:
                size = v
        elif wire == 2:
            ln, pos = _read_varint(val, pos)
            sub = val[pos : pos + ln]
            pos += ln
            if field == 2:
                sp = 0
                while sp < len(sub):
                    stag, sp = _read_varint(sub, sp)
                    sf, sw = stag >> 3, stag & 7
                    if sw == 2:
                        sln, sp = _read_varint(sub, sp)
                        dsub = sub[sp : sp + sln]
                        sp += sln
                        if sf == 2:
                            dp = 0
                            dim_val = 0
                            while dp < len(dsub):
                                dtag, dp = _read_varint(dsub, dp)
                                if (dtag >> 3) == 1:
                                    dim_val, dp = _read_varint(dsub, dp)
                                elif (dtag & 7) == 0:
                                    _, dp = _read_varint(dsub, dp)
                                elif (dtag & 7) == 2:
                                    dln, dp = _read_varint(dsub, dp)
                                    dp += dln
                            shape.append(dim_val)
                    elif sw == 0:
                        _, sp = _read_varint(sub, sp)
        elif wire == 5:
            pos += 4
        elif wire == 1:
            pos += 8
    return dtype, tuple(shape), offset, size


def load_tf_checkpoint(prefix: Path) -> Dict[str, np.ndarray]:
    raw = Path(f"{prefix}.index").read_bytes()
    footer = raw[-48:]
    p = 0
    _, p = _read_varint(footer, p)
    _, p = _read_varint(footer, p)
    idx_off, p = _read_varint(footer, p)
    idx_sz, p = _read_varint(footer, p)
    index_entries = _read_block(raw, idx_off, idx_sz)
    data_bytes = Path(f"{prefix}.data-00000-of-00001").read_bytes()
    tensors: Dict[str, np.ndarray] = {}
    for _, handle in index_entries:
        hp = 0
        boff, hp = _read_varint(handle, hp)
        bsz, hp = _read_varint(handle, hp)
        for k, v in _read_block(raw, boff, bsz):
            name = k.decode("utf-8", "ignore")
            if not name or name.startswith("_"):
                continue
            _, shape, off, sz = _parse_bundle_entry(v)
            arr = np.frombuffer(data_bytes, dtype=np.float32, count=sz // 4, offset=off).reshape(shape).copy()
            tensors[name] = arr
    return tensors


def build_dped_onnx(tensors: Dict[str, np.ndarray], out_path: Path) -> None:
    """Build an exact ONNX graph matching aiff22/DPED models.py resnet()."""
    nodes = []
    initializers = []

    def add_init(name: str, arr: np.ndarray) -> str:
        initializers.append(numpy_helper.from_array(arr.astype(np.float32), name=name))
        return name

    def add_conv(inp: str, idx: int, ksize: int, out_name: str) -> str:
        w_tf = tensors[f"generator/W{idx}"]  # HWIO
        b_tf = tensors[f"generator/b{idx}"]
        w_onnx = np.transpose(w_tf, (3, 2, 0, 1)).copy()  # OIHW
        pad = ksize // 2
        w_name = add_init(f"W{idx}", w_onnx)
        b_name = add_init(f"b{idx}", b_tf)
        nodes.append(
            helper.make_node(
                "Conv",
                inputs=[inp, w_name, b_name],
                outputs=[out_name],
                kernel_shape=[ksize, ksize],
                pads=[pad, pad, pad, pad],
                strides=[1, 1],
            )
        )
        return out_name

    def add_instnorm(inp: str, var_pair_idx: int, out_name: str) -> str:
        # In models.py: shift is created first (even Variable), scale second (odd Variable)
        shift_idx = var_pair_idx * 2
        scale_idx = var_pair_idx * 2 + 1
        shift_key = "generator/Variable" if shift_idx == 0 else f"generator/Variable_{shift_idx}"
        scale_key = f"generator/Variable_{scale_idx}"
        scale_name = add_init(f"in_scale_{var_pair_idx}", tensors[scale_key])
        shift_name = add_init(f"in_shift_{var_pair_idx}", tensors[shift_key])
        nodes.append(
            helper.make_node(
                "InstanceNormalization",
                inputs=[inp, scale_name, shift_name],
                outputs=[out_name],
                epsilon=1e-3,
            )
        )
        return out_name

    # Layer 1: 9x9 conv + ReLU
    c1_pre = add_conv("input", 1, 9, "c1_conv")
    nodes.append(helper.make_node("Relu", [c1_pre], ["c1"]))

    # 4 Residual blocks (W2..W9) with InstanceNorm + ReLU + skip connection
    prev = "c1"
    for block in range(4):
        w_a = 2 + block * 2
        w_b = w_a + 1
        ca_conv = add_conv(prev, w_a, 3, f"b{block}_ca_conv")
        ca_in = add_instnorm(ca_conv, block * 2, f"b{block}_ca_in")
        ca_relu = f"b{block}_ca_relu"
        nodes.append(helper.make_node("Relu", [ca_in], [ca_relu]))

        cb_conv = add_conv(ca_relu, w_b, 3, f"b{block}_cb_conv")
        cb_in = add_instnorm(cb_conv, block * 2 + 1, f"b{block}_cb_in")
        cb_relu = f"b{block}_cb_relu"
        nodes.append(helper.make_node("Relu", [cb_in], [cb_relu]))

        block_out = f"res_{block}"
        nodes.append(helper.make_node("Add", [cb_relu, prev], [block_out]))
        prev = block_out

    # Layers 10 & 11: 3x3 conv + ReLU
    c10_pre = add_conv(prev, 10, 3, "c10_conv")
    nodes.append(helper.make_node("Relu", [c10_pre], ["c10"]))
    c11_pre = add_conv("c10", 11, 3, "c11_conv")
    nodes.append(helper.make_node("Relu", [c11_pre], ["c11"]))

    # Layer 12: 9x9 conv + tanh * 0.58 + 0.5 -> clip [0, 1]
    c12_pre = add_conv("c11", 12, 9, "c12_conv")
    nodes.append(helper.make_node("Tanh", [c12_pre], ["c12_tanh"]))
    mul_c = add_init("out_mul", np.array([0.58], dtype=np.float32))
    add_c = add_init("out_add", np.array([0.50], dtype=np.float32))
    min_c = add_init("out_min", np.array(0.0, dtype=np.float32))
    max_c = add_init("out_max", np.array(1.0, dtype=np.float32))
    nodes.append(helper.make_node("Mul", ["c12_tanh", mul_c], ["c12_scaled"]))
    nodes.append(helper.make_node("Add", ["c12_scaled", add_c], ["c12_shifted"]))
    nodes.append(helper.make_node("Clip", ["c12_shifted", min_c, max_c], ["output"]))

    inp_val = helper.make_tensor_value_info("input", TensorProto.FLOAT, [1, 3, "H", "W"])
    out_val = helper.make_tensor_value_info("output", TensorProto.FLOAT, [1, 3, "H", "W"])
    graph = helper.make_graph(nodes, "dped_resnet", [inp_val], [out_val], initializer=initializers)
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 13)])
    model.ir_version = 8
    onnx.checker.check_model(model)
    onnx.save(model, str(out_path))
    print(f"Saved valid ONNX model: {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    models_dir = Path(__file__).resolve().parent / "models_dped"
    for name in ("iphone_orig", "sony_orig"):
        prefix = models_dir / name
        if Path(f"{prefix}.index").exists():
            tensors = load_tf_checkpoint(prefix)
            build_dped_onnx(tensors, models_dir / f"dped_{name.replace('_orig', '')}.onnx")
