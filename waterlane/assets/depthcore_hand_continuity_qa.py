#!/usr/bin/env python3
"""DepthCore Egocentric Hand Annotation Continuity QA Standard — Reference Verifier.

Evaluates hand-annotation temporal continuity directly on delivered chunk files:
  - hand_camera.npz  (joints2d, joints3d, valid, K, fps, t_ns)
  - camera_pose.npz  (c2w)

Implements the 5-layer physics-based QA specification:
  Layer 1: 2D/3D Reprojection Self-Consistency
  Layer 2: World-Frame 3D Kinematic Velocity (fps-normalized, head-rotation decoupled)
  Layer 3: 1-5 Frame Spike-and-Return Pulse Detector
  Layer 4: Left/Right Hand Swap & Far-Bystander Depth Guard
  Layer 5: Scene-Adaptive Pass / Warn / Fail Verdict
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np


# Scene-adaptive physical continuity thresholds (Pass / Warn ceilings)
SCENE_PROFILES: dict[str, dict[str, float]] = {
    "standard": {
        "reproj_p95_pass_px": 0.50,
        "world_jump_thresh_m": 0.15,          # 15 cm/frame (4.5 m/s at 30 Hz)
        "world_vel_thresh_mps": 4.50,         # fps-normalized velocity gate
        "world_jump_rate_pass": 0.0030,       # <= 0.30% PASS
        "world_jump_rate_warn": 0.0100,       # <= 1.00% WARN, > 1.00% FAIL
        "spike_rate_pass": 0.0020,            # <= 0.20% PASS
        "spike_rate_warn": 0.0080,            # <= 0.80% WARN
        "lr_swap_rate_pass": 0.0010,          # <= 0.10% PASS
        "bystander_z_max_m": 1.35,            # workspace outer depth guard
    },
    "high_motion_closeup": {
        "reproj_p95_pass_px": 0.50,
        "world_jump_thresh_m": 0.15,
        "world_vel_thresh_mps": 5.00,         # rapid grooming / cooking / craft
        "world_jump_rate_pass": 0.0050,       # <= 0.50% PASS
        "world_jump_rate_warn": 0.0150,       # <= 1.50% WARN, > 1.50% FAIL
        "spike_rate_pass": 0.0030,            # <= 0.30% PASS
        "spike_rate_warn": 0.0100,            # <= 1.00% WARN
        "lr_swap_rate_pass": 0.0015,          # <= 0.15% PASS
        "bystander_z_max_m": 1.35,
    },
}


def compute_camera_rotation_deg(c2w: np.ndarray) -> np.ndarray:
    """Per-step head rotation angle |Delta theta| in degrees, shape (N-1,)."""
    r_rel = np.matmul(c2w[:-1, :3, :3].transpose(0, 2, 1), c2w[1:, :3, :3])
    traces = np.trace(r_rel, axis1=1, axis2=2)
    cos_theta = np.clip((traces - 1.0) * 0.5, -1.0, 1.0)
    return np.degrees(np.arccos(cos_theta))


def detect_spike_and_return(
    pos_w: np.ndarray,
    valid: np.ndarray,
    jump_thresh_m: float = 0.15,
    return_thresh_m: float = 0.08,
    max_width: int = 5,
) -> np.ndarray:
    """Flag isolated 1..max_width frame teleportation spikes in world space.

    Args:
        pos_w: (N, 3) world-frame hand reference position (21-joint median).
        valid: (N,) boolean validity mask for one hand.
    Returns:
        Boolean array of shape (N,) marking frames belonging to spike-and-return pulses.
    """
    n = len(pos_w)
    is_spike = np.zeros(n, dtype=bool)
    step = np.linalg.norm(pos_w[1:] - pos_w[:-1], axis=-1)
    pair_ok = valid[1:] & valid[:-1]
    jump_starts = np.where(pair_ok & (step > jump_thresh_m))[0]

    for t0 in jump_starts:
        if is_spike[t0 + 1]:
            continue
        for w in range(1, max_width + 1):
            t_end = t0 + w + 1
            if t_end >= n or not valid[t_end]:
                continue
            span_dist = np.linalg.norm(pos_w[t_end] - pos_w[t0])
            if span_dist <= return_thresh_m * (1.0 + 0.35 * w):
                deviations = []
                for k in range(1, w + 1):
                    if not valid[t0 + k]:
                        continue
                    alpha = k / (w + 1)
                    interp = (1.0 - alpha) * pos_w[t0] + alpha * pos_w[t_end]
                    deviations.append(np.linalg.norm(pos_w[t0 + k] - interp))
                if deviations and max(deviations) > jump_thresh_m:
                    is_spike[t0 + 1 : t_end] = True
                    break
    return is_spike


def evaluate_chunk(
    hand_npz: Path,
    pose_npz: Path,
    scene_profile: str = "high_motion_closeup",
) -> dict[str, Any]:
    """Run full 5-layer DepthCore Hand Continuity QA on one chunk."""
    cfg = SCENE_PROFILES[scene_profile]
    hand = np.load(hand_npz)
    pose = np.load(pose_npz)

    j2d = hand["joints2d"].astype(np.float64)   # (N, 2, 21, 2)
    j3d = hand["joints3d"].astype(np.float64)   # (N, 2, 21, 3)
    valid = hand["valid"].astype(bool)          # (N, 2)
    K = hand["K"].astype(np.float64)            # (3, 3)
    fps = float(hand["fps"])
    c2w = pose["c2w"].astype(np.float64)        # (N, 4, 4)

    n_frames = len(j3d)
    if "t_ns" in hand and n_frames > 1:
        dt = np.diff(hand["t_ns"].astype(np.float64)) * 1e-9
        dt = np.where((dt > 1e-4) & (dt < 1.0), dt, 1.0 / fps)
    else:
        dt = np.full(max(n_frames - 1, 0), 1.0 / fps, dtype=np.float64)

    # Layer 1: 2D / 3D Reprojection Self-Consistency
    z_cam = np.maximum(j3d[..., 2], 1e-6)
    u_proj = K[0, 0] * (j3d[..., 0] / z_cam) + K[0, 2]
    v_proj = K[1, 1] * (j3d[..., 1] / z_cam) + K[1, 2]
    proj_2d = np.stack([u_proj, v_proj], axis=-1)
    reproj_err = np.linalg.norm(j2d - proj_2d, axis=-1)  # (N, 2, 21)
    valid_reproj = reproj_err[valid]
    reproj_p95 = float(np.percentile(valid_reproj, 95)) if valid_reproj.size else 0.0
    reproj_max = float(np.max(valid_reproj)) if valid_reproj.size else 0.0

    # Transform 3D joints from camera frame to world frame
    R = c2w[:, :3, :3]  # (N, 3, 3)
    t = c2w[:, :3, 3]   # (N, 3)
    j3d_world = np.einsum("nij,nhkj->nhki", R, j3d) + t[:, None, None, :]

    # Reference hand center: 21-joint median (robust to fingertip flicks)
    hand_center_w = np.median(j3d_world, axis=2)  # (N, 2, 3)
    hand_z_cam = np.median(j3d[..., 2], axis=2)   # (N, 2)

    # Layer 2: World-Frame 3D Kinematic Velocity & Legacy 2D Comparison
    pair_valid = valid[1:] & valid[:-1]           # (N-1, 2)
    n_pairs = int(pair_valid.sum())

    step_2d_max = np.linalg.norm(j2d[1:] - j2d[:-1], axis=-1).max(axis=-1)
    step_3d_w = np.linalg.norm(hand_center_w[1:] - hand_center_w[:-1], axis=-1)
    vel_3d_w = step_3d_w / dt[:, None]            # m/s, fps-normalized
    cam_rot_deg = compute_camera_rotation_deg(c2w)

    gt25_2d = pair_valid & (step_2d_max > 25.0)
    gt_world_anom = pair_valid & (vel_3d_w > cfg["world_vel_thresh_mps"]) & (
        step_3d_w > cfg["world_jump_thresh_m"]
    )
    gt25_valid_world = gt25_2d & (step_3d_w <= 0.10)

    # Layer 3: 1-5 Frame Spike-and-Return Pulse Detector (fps-normalized)
    median_dt = float(np.median(dt)) if dt.size else (1.0 / fps)
    eff_jump_m = max(cfg["world_jump_thresh_m"], cfg["world_vel_thresh_mps"] * median_dt)
    eff_return_m = max(0.08, 0.08 * (median_dt * 30.0))
    spike_frames = 0
    for side in (0, 1):
        spike_mask = detect_spike_and_return(
            hand_center_w[:, side],
            valid[:, side],
            jump_thresh_m=eff_jump_m,
            return_thresh_m=eff_return_m,
        )
        spike_frames += int(spike_mask.sum())

    # Layer 4: L/R Swap & Far-Bystander Depth Guard
    both_pair = pair_valid[:, 0] & pair_valid[:, 1]
    d_ll = np.linalg.norm(hand_center_w[1:, 0] - hand_center_w[:-1, 0], axis=-1)
    d_rr = np.linalg.norm(hand_center_w[1:, 1] - hand_center_w[:-1, 1], axis=-1)
    d_lr = np.linalg.norm(hand_center_w[1:, 0] - hand_center_w[:-1, 1], axis=-1)
    d_rl = np.linalg.norm(hand_center_w[1:, 1] - hand_center_w[:-1, 0], axis=-1)
    mutual_swap = both_pair & ((d_ll + d_rr) > 2.0 * eff_jump_m) & (
        (d_lr + d_rl) < 0.5 * (d_ll + d_rr)
    )
    single_cross_l = both_pair & (d_ll > eff_jump_m) & (d_lr < 0.12) & (d_lr < 0.4 * d_ll)
    single_cross_r = both_pair & (d_rr > eff_jump_m) & (d_rl < 0.12) & (d_rl < 0.4 * d_rr)
    lr_swap = mutual_swap | single_cross_l | single_cross_r

    far_bystander = pair_valid & (
        (hand_z_cam[1:] > cfg["bystander_z_max_m"])
        & (np.abs(hand_z_cam[1:] - hand_z_cam[:-1]) > 0.25)
    )

    # Layer 5: Acceptance Tier Classification
    denom = max(n_pairs, 1)
    world_anom_rate = float(gt_world_anom.sum()) / denom
    spike_rate = float(spike_frames) / denom
    lr_swap_rate = float(lr_swap.sum()) / max(int(both_pair.sum()), 1)

    if reproj_p95 > cfg["reproj_p95_pass_px"]:
        verdict = "FAIL"
    elif (
        world_anom_rate > cfg["world_jump_rate_warn"]
        or spike_rate > cfg["spike_rate_warn"]
    ):
        verdict = "FAIL"
    elif (
        world_anom_rate > cfg["world_jump_rate_pass"]
        or spike_rate > cfg["spike_rate_pass"]
        or lr_swap_rate > cfg["lr_swap_rate_pass"]
    ):
        verdict = "WARN"
    else:
        verdict = "PASS"

    return {
        "verdict": verdict,
        "profile": scene_profile,
        "fps": fps,
        "n_valid_pairs": n_pairs,
        "layer1_reproj_p95_px": round(reproj_p95, 6),
        "layer1_reproj_max_px": round(reproj_max, 6),
        "legacy_2d_gt25_rate_pct": round(100.0 * float(gt25_2d.sum()) / denom, 3),
        "gt25_physically_valid_pct": round(
            100.0 * float(gt25_valid_world.sum()) / max(int(gt25_2d.sum()), 1), 2
        ),
        "layer2_world_anom_rate_pct": round(100.0 * world_anom_rate, 4),
        "layer3_spike_pulse_rate_pct": round(100.0 * spike_rate, 4),
        "layer4_lr_swap_count": int(lr_swap.sum()),
        "layer4_far_bystander_jumps": int(far_bystander.sum()),
        "head_rot_p95_deg_per_frame": round(
            float(np.percentile(cam_rot_deg, 95)) if cam_rot_deg.size else 0.0, 2
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="DepthCore Hand Continuity QA")
    parser.add_argument("--hand", type=Path, required=True, help="Path to hand_camera.npz")
    parser.add_argument("--pose", type=Path, required=True, help="Path to camera_pose.npz")
    parser.add_argument(
        "--profile",
        choices=sorted(SCENE_PROFILES.keys()),
        default="high_motion_closeup",
    )
    args = parser.parse_args()
    result = evaluate_chunk(args.hand, args.pose, args.profile)
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
