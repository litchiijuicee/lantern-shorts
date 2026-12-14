from __future__ import annotations

import argparse
import random
from pathlib import Path

from . import DEFAULT_SAMPLE_RATE, MAX_DURATION_SECONDS
from .dsp import AudioBuffer, fade_in_out, mix_into, normalize, silence, write_wav
from .instruments import filtered_noise, midi_frequency, soft_tone


def generate_ambient(
    duration: float = 24.0,
    sample_rate: int = DEFAULT_SAMPLE_RATE,
    seed: int = 17,
) -> AudioBuffer:
    if not 0 < duration <= MAX_DURATION_SECONDS:
        raise ValueError(f"duration must be greater than 0 and at most {MAX_DURATION_SECONDS} seconds")
    rng = random.Random(seed)
    mix = silence(duration, sample_rate, channels=2)

    air = filtered_noise(
        duration,
        sample_rate,
        rng,
        amplitude=0.035,
        cutoff_hz=520,
        attack=min(2.0, duration * 0.2),
        release=min(2.5, duration * 0.25),
    )
    mix_into(mix, air, gain=0.6)

    drone = soft_tone(
        110.0,
        duration,
        sample_rate,
        amplitude=0.034,
        attack=min(3.0, duration * 0.25),
        release=min(3.0, duration * 0.25),
        harmonics=((1, 1.0), (2, 0.18), (3, 0.04)),
    )
    mix_into(mix, drone, gain=0.72, pan=-0.08)

    scale = (0, 2, 5, 7, 9)
    start = 0.4
    while start < duration:
        note = 60 + rng.choice(scale) + rng.choice((0, 0, 12))
        note_duration = min(rng.uniform(4.5, 7.5), duration - start)
        tone = soft_tone(
            midi_frequency(note),
            note_duration,
            sample_rate,
            amplitude=rng.uniform(0.025, 0.045),
            attack=min(1.3, note_duration * 0.25),
            release=min(2.0, note_duration * 0.35),
            harmonics=((1, 1.0), (2, 0.08)),
        )
        mix_into(mix, tone, start_seconds=start, gain=0.72, pan=rng.uniform(-0.55, 0.55))
        start += rng.uniform(4.0, 6.4)

    return normalize(fade_in_out(mix, 1.1, min(2.2, duration * 0.3)), 0.72)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate an original, soft ambient music bed.")
    parser.add_argument("--seconds", type=float, default=24.0)
    parser.add_argument("--sample-rate", type=int, default=DEFAULT_SAMPLE_RATE)
    parser.add_argument("--seed", type=int, default=17)
    parser.add_argument("--out", type=Path, default=Path("ambient-music.wav"))
    args = parser.parse_args()
    audio = generate_ambient(args.seconds, args.sample_rate, args.seed)
    write_wav(args.out, audio)
    print(f"Saved original ambient WAV: {args.out}")


if __name__ == "__main__":
    main()
