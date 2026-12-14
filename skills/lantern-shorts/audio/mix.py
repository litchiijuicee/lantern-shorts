from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from . import DEFAULT_SAMPLE_RATE, MAX_DURATION_SECONDS
from .dsp import AudioBuffer, mix_into, normalize, read_wav, resample, silence, to_channels, write_wav


@dataclass(frozen=True)
class MixItem:
    audio: AudioBuffer
    start_seconds: float = 0.0
    gain: float = 1.0
    pan: float = 0.0


def mix_tracks(
    items: Iterable[MixItem],
    duration_seconds: float,
    sample_rate: int = DEFAULT_SAMPLE_RATE,
    target_peak: float = 0.9,
) -> AudioBuffer:
    if not 0 < duration_seconds <= MAX_DURATION_SECONDS:
        raise ValueError(f"mix duration must be greater than 0 and at most {MAX_DURATION_SECONDS} seconds")
    result = silence(duration_seconds, sample_rate, channels=2)
    for item in items:
        if not math.isfinite(item.start_seconds) or item.start_seconds < 0:
            raise ValueError("track start_seconds must be finite and non-negative")
        if not math.isfinite(item.gain) or item.gain < 0:
            raise ValueError("track gain must be finite and non-negative")
        if not -1 <= item.pan <= 1:
            raise ValueError("track pan must be between -1 and 1")
        audio = resample(item.audio, sample_rate)
        mix_into(result, to_channels(audio, 2), item.start_seconds, item.gain, item.pan)
    return normalize(result, target_peak)


def mix_files(
    tracks: Iterable[tuple[Path, float, float, float]],
    duration_seconds: float,
    output: Path,
    sample_rate: int = DEFAULT_SAMPLE_RATE,
    target_peak: float = 0.9,
) -> AudioBuffer:
    items = [
        MixItem(read_wav(path), start_seconds, gain, pan)
        for path, start_seconds, gain, pan in tracks
    ]
    result = mix_tracks(items, duration_seconds, sample_rate, target_peak)
    write_wav(output, result)
    return result
