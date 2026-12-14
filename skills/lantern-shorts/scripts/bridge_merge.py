#!/usr/bin/env python3
import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from bridge_utils import BridgeError, normalize_shots, read_bridge


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Join shot clips in bridge.json order using FFmpeg's concat demuxer."
    )
    parser.add_argument("--bridge", required=True, help="Path to the project's bridge.json")
    parser.add_argument("--clips", required=True, help="Folder containing shot-01.mp4, shot-02.mp4, ...")
    parser.add_argument("--out", required=True, help="Output video path")
    parser.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg executable (default: ffmpeg)")
    parser.add_argument("--overwrite", action="store_true", help="Replace an existing output file")
    return parser.parse_args(argv)


def ffconcat_quote(path):
    return path.resolve().as_posix().replace("'", "'\\''")


def merge(bridge_path, clips_dir, output, ffmpeg="ffmpeg", overwrite=False):
    bridge, _ = read_bridge(bridge_path)
    shots = normalize_shots(bridge)
    clips_dir = Path(clips_dir).resolve()
    output = Path(output).resolve()
    executable = shutil.which(ffmpeg)
    if executable is None and Path(ffmpeg).is_file():
        executable = str(Path(ffmpeg).resolve())
    if executable is None:
        raise BridgeError(
            f"FFmpeg executable not found: {ffmpeg}. Install FFmpeg or pass --ffmpeg."
        )

    clips = [
        clips_dir / f"shot-{shot['index'] + 1:02d}.mp4"
        for shot in shots
    ]
    missing = [clip for clip in clips if not clip.is_file()]
    if missing:
        raise BridgeError("Missing shot clips: " + ", ".join(str(path) for path in missing))
    if output in clips:
        raise BridgeError("The output path must not overwrite one of the input clips.")
    if output.exists() and not overwrite:
        raise BridgeError(f"Output already exists: {output} (pass --overwrite to replace it)")

    output.parent.mkdir(parents=True, exist_ok=True)
    concat_path = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            suffix=".ffconcat",
            prefix="lantern-shots-",
            dir=output.parent,
            delete=False,
        ) as file:
            concat_path = Path(file.name)
            file.write("ffconcat version 1.0\n")
            for clip in clips:
                file.write(f"file '{ffconcat_quote(clip)}'\n")

        command = [
            executable,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y" if overwrite else "-n",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_path),
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            str(output),
        ]
        try:
            result = subprocess.run(command, capture_output=True, text=True, check=False)
        except OSError as error:
            raise BridgeError(f"Could not start FFmpeg: {error}") from error
        if result.returncode != 0:
            details = result.stderr.strip() or result.stdout.strip() or "no diagnostic output"
            raise BridgeError(
                "FFmpeg could not concatenate the clips. Ensure every clip has matching "
                f"streams, codec, resolution, and frame rate. Details: {details}"
            )
    finally:
        if concat_path is not None:
            concat_path.unlink(missing_ok=True)
    return output


def main(argv=None):
    args = parse_args(argv)
    try:
        output = merge(
            args.bridge,
            args.clips,
            args.out,
            ffmpeg=args.ffmpeg,
            overwrite=args.overwrite,
        )
    except (BridgeError, OSError) as error:
        print(f"bridge_merge: {error}", file=sys.stderr)
        return 1
    print(f"Joined shot clips: {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
