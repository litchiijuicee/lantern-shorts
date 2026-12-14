from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import Any

from . import DEFAULT_SAMPLE_RATE, MAX_DURATION_SECONDS
from .dsp import AudioBuffer, read_wav, write_wav
from .mix import MixItem, mix_tracks


def _number(value: Any, label: str, minimum: float, maximum: float) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{label} must be a number")
    number = float(value)
    if not math.isfinite(number) or not minimum <= number <= maximum:
        raise ValueError(f"{label} must be between {minimum} and {maximum}")
    return number


def render_timeline(cue_file: str | Path) -> tuple[AudioBuffer, dict[str, Any]]:
    cue_path = Path(cue_file).resolve()
    config = json.loads(cue_path.read_text(encoding="utf-8"))
    if not isinstance(config, dict) or config.get("schema_version") != "1.0":
        raise ValueError("cue file must be an object with schema_version '1.0'")
    duration = _number(config.get("duration_seconds"), "duration_seconds", 0.01, MAX_DURATION_SECONDS)
    sample_rate_value = _number(
        config.get("sample_rate", DEFAULT_SAMPLE_RATE),
        "sample_rate",
        8000,
        96000,
    )
    if not sample_rate_value.is_integer():
        raise ValueError("sample_rate must be a whole number")
    sample_rate = int(sample_rate_value)
    target_peak = _number(config.get("target_peak", 0.9), "target_peak", 0.1, 1.0)
    tracks = config.get("tracks")
    if not isinstance(tracks, list) or not tracks or len(tracks) > 64:
        raise ValueError("tracks must be a non-empty array with at most 64 items")

    project_root = cue_path.parent.resolve()
    items = []
    for index, track in enumerate(tracks):
        if not isinstance(track, dict):
            raise ValueError(f"track {index} must be an object")
        source_name = track.get("file")
        if not isinstance(source_name, str) or not source_name:
            raise ValueError(f"track {index} needs a relative WAV file path")
        source_path = Path(source_name)
        if source_path.is_absolute():
            raise ValueError(f"track {index} file path must be relative to the cue file")
        resolved_source = (project_root / source_path).resolve()
        try:
            resolved_source.relative_to(project_root)
        except ValueError as error:
            raise ValueError(f"track {index} path must stay inside the cue directory") from error

        start = _number(track.get("start_seconds", 0), f"track {index} start_seconds", 0, duration)
        gain = _number(track.get("gain", 1), f"track {index} gain", 0, 2)
        pan = _number(track.get("pan", 0), f"track {index} pan", -1, 1)
        items.append(MixItem(read_wav(resolved_source), start, gain, pan))

    return mix_tracks(items, duration, sample_rate, target_peak), config


def main() -> None:
    parser = argparse.ArgumentParser(description="Mix project-local WAV cues into one original short soundtrack.")
    parser.add_argument("cues", type=Path, help="JSON cue file; input tracks must be project-local WAV files")
    parser.add_argument("--out", type=Path, help="output WAV path (default: mix.wav beside cues)")
    args = parser.parse_args()
    audio, _ = render_timeline(args.cues)
    output = args.out or args.cues.resolve().parent / "mix.wav"
    write_wav(output, audio)
    print(f"Saved mixed WAV: {output}")


if __name__ == "__main__":
    main()
