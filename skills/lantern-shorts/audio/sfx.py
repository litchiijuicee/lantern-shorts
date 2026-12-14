from __future__ import annotations

import random

from . import DEFAULT_SAMPLE_RATE
from .dsp import AudioBuffer, mix_into, silence, to_channels
from .instruments import filtered_noise, sine_sweep, soft_tone


def make_sfx(
    kind: str,
    duration: float | None = None,
    sample_rate: int = DEFAULT_SAMPLE_RATE,
    seed: int = 29,
) -> AudioBuffer:
    defaults = {"chime": 2.4, "wisp": 1.8, "wind": 5.0, "pulse": 1.3}
    if kind not in defaults:
        raise ValueError(f"unknown sound kind {kind!r}; choose from {', '.join(defaults)}")
    length = defaults[kind] if duration is None else duration
    if not 0 < length <= 30:
        raise ValueError("SFX duration must be greater than 0 and at most 30 seconds")
    rng = random.Random(seed)
    result = silence(length, sample_rate, channels=2)

    if kind == "chime":
        root = rng.choice((659.25, 739.99, 783.99, 880.0))
        for offset, ratio, level, pan in (
            (0.0, 1.0, 0.17, -0.15),
            (0.14, 1.5, 0.085, 0.22),
            (0.38, 2.0, 0.045, 0.08),
        ):
            if offset >= length:
                continue
            tone = soft_tone(
                root * ratio,
                min(length - offset, rng.uniform(0.8, 1.5)),
                sample_rate,
                amplitude=level,
                attack=0.015,
                release=min(1.2, length - offset),
                harmonics=((1, 1.0), (2, 0.035)),
            )
            mix_into(result, tone, start_seconds=offset, pan=pan)
    elif kind == "wisp":
        sweep = sine_sweep(980, 530, length, sample_rate, amplitude=0.12, release=min(0.8, length))
        shimmer = soft_tone(
            1320,
            length,
            sample_rate,
            amplitude=0.025,
            attack=min(0.18, length * 0.2),
            release=min(0.9, length * 0.4),
            harmonics=((1, 1.0),),
        )
        mix_into(result, sweep, pan=-0.25)
        mix_into(result, shimmer, gain=0.45, pan=0.25)
    elif kind == "wind":
        noise = filtered_noise(
            length,
            sample_rate,
            rng,
            amplitude=0.12,
            cutoff_hz=750,
            attack=min(0.9, length * 0.25),
            release=min(1.4, length * 0.3),
        )
        mix_into(result, noise, gain=0.8, pan=0.0)
    else:
        sweep = sine_sweep(150, 72, length, sample_rate, amplitude=0.16, release=min(0.5, length))
        mix_into(result, sweep)

    return to_channels(result, 2)
