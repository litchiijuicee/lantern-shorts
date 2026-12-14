from __future__ import annotations

import argparse
from pathlib import Path

from . import DEFAULT_SAMPLE_RATE
from .dsp import normalize, write_wav
from .sfx import make_sfx


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate an original procedural fantasy sound effect.")
    parser.add_argument("--kind", choices=("chime", "wisp", "wind", "pulse"), default="chime")
    parser.add_argument("--seconds", type=float)
    parser.add_argument("--sample-rate", type=int, default=DEFAULT_SAMPLE_RATE)
    parser.add_argument("--seed", type=int, default=29)
    parser.add_argument("--out", type=Path, default=Path("sound-effect.wav"))
    args = parser.parse_args()
    audio = make_sfx(args.kind, args.seconds, args.sample_rate, args.seed)
    write_wav(args.out, normalize(audio, 0.78))
    print(f"Saved original {args.kind} WAV: {args.out}")


if __name__ == "__main__":
    main()
