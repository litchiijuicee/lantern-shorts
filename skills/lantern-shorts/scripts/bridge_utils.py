import json
import math
from pathlib import Path


class BridgeError(ValueError):
    pass


def read_bridge(path):
    bridge_path = Path(path).resolve()
    try:
        bridge = json.loads(bridge_path.read_text(encoding="utf-8"))
    except OSError as error:
        raise BridgeError(f"Cannot read bridge file {bridge_path}: {error}") from error
    except json.JSONDecodeError as error:
        raise BridgeError(f"Invalid JSON in {bridge_path}: {error}") from error
    if not isinstance(bridge, dict):
        raise BridgeError("Bridge root must be a JSON object.")
    return bridge, bridge_path


def normalize_shots(bridge, fps=30, require_complete=True):
    if isinstance(fps, bool) or not isinstance(fps, int) or fps < 1 or fps > 120:
        raise BridgeError("FPS must be an integer from 1 to 120.")

    duration = bridge.get("duration_seconds")
    if isinstance(duration, bool) or not isinstance(duration, (int, float)):
        raise BridgeError("duration_seconds must be a number.")
    if not math.isfinite(duration) or duration <= 0 or duration > 90:
        raise BridgeError("duration_seconds must be greater than 0 and at most 90.")

    shots = bridge.get("shots")
    if not isinstance(shots, list) or not shots:
        raise BridgeError("shots must be a non-empty array.")

    normalized = []
    previous_end = None
    tolerance = 0.5 / fps
    for index, shot in enumerate(shots):
        if not isinstance(shot, dict):
            raise BridgeError(f"Shot {index + 1} must be a JSON object.")
        start = shot.get("start_s")
        end = shot.get("end_s")
        if (
            isinstance(start, bool)
            or isinstance(end, bool)
            or not isinstance(start, (int, float))
            or not isinstance(end, (int, float))
            or not math.isfinite(start)
            or not math.isfinite(end)
        ):
            raise BridgeError(f"Shot {index + 1} needs numeric start_s and end_s.")
        if start < 0 or end <= start or end > duration + tolerance:
            raise BridgeError(
                f"Shot {index + 1} has invalid timing ({start} to {end} seconds)."
            )
        if previous_end is not None and start < previous_end - tolerance:
            raise BridgeError(f"Shot {index + 1} overlaps the previous shot.")
        if require_complete and previous_end is not None:
            if abs(start - previous_end) > tolerance:
                raise BridgeError(f"There is a gap before shot {index + 1}.")

        start_frame = round(start * fps)
        end_frame = round(end * fps)
        if end_frame <= start_frame:
            raise BridgeError(
                f"Shot {index + 1} is shorter than one frame at {fps} FPS."
            )
        normalized.append(
            {
                "index": index,
                "shot_id": str(shot.get("shot_id", f"S{index + 1:02d}")),
                "start_s": float(start),
                "end_s": float(end),
                "start_frame": start_frame,
                "end_frame": end_frame,
                "duration_frames": end_frame - start_frame,
                "shot": shot,
            }
        )
        previous_end = end

    if require_complete:
        if abs(normalized[0]["start_s"]) > tolerance:
            raise BridgeError("The first shot must start at 0 seconds.")
        if abs(normalized[-1]["end_s"] - duration) > tolerance:
            raise BridgeError("The last shot must end at duration_seconds.")
        expected_frames = round(duration * fps)
        if normalized[-1]["end_frame"] != expected_frames:
            raise BridgeError("The shot timeline does not cover the composition frames.")

    return normalized
