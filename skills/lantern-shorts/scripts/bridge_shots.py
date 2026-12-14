#!/usr/bin/env python3
import argparse
import csv
import json
import sys
from pathlib import Path

from bridge_utils import BridgeError, normalize_shots, read_bridge


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Create Remotion input-props files for each bridge shot."
    )
    parser.add_argument("--bridge", required=True, help="Path to the project's bridge.json")
    parser.add_argument(
        "--out",
        help="Output folder (default: <project>/renders/remotion)",
    )
    parser.add_argument("--fps", type=int, default=30, help="Composition FPS (default: 30)")
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Replace generated files with matching names",
    )
    return parser.parse_args(argv)


def write_json(path, value):
    path.write_text(f"{json.dumps(value, indent=2, ensure_ascii=False)}\n", encoding="utf-8")


def generate(bridge_path, out_dir, fps=30, overwrite=False):
    bridge, resolved_bridge_path = read_bridge(bridge_path)
    shots = normalize_shots(bridge, fps=fps)
    out_dir = Path(out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    generated_names = ["full.props.json", "manifest.json", "shots.csv"] + [
        f"shot-{shot['index'] + 1:02d}.props.json" for shot in shots
    ]
    existing = [out_dir / name for name in generated_names if (out_dir / name).exists()]
    if existing and not overwrite:
        raise BridgeError(
            "Generated files already exist; pass --overwrite to replace them: "
            + ", ".join(str(path) for path in existing)
        )

    write_json(out_dir / "full.props.json", {"bridge": bridge})
    manifest = {
        "bridge": str(resolved_bridge_path),
        "fps": fps,
        "composition_id": "LanternShort",
        "shots": [],
    }
    with (out_dir / "shots.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(
            [
                "shot_id",
                "start_s",
                "end_s",
                "start_frame",
                "end_frame_exclusive",
                "duration_frames",
                "props_file",
                "output_file",
            ]
        )
        for shot in shots:
            number = shot["index"] + 1
            props_name = f"shot-{number:02d}.props.json"
            output_name = f"shot-{number:02d}.mp4"
            write_json(
                out_dir / props_name,
                {"bridge": bridge, "selectedShotIndex": shot["index"]},
            )
            manifest["shots"].append(
                {
                    "shot_id": shot["shot_id"],
                    "start_s": shot["start_s"],
                    "end_s": shot["end_s"],
                    "start_frame": shot["start_frame"],
                    "end_frame_exclusive": shot["end_frame"],
                    "duration_frames": shot["duration_frames"],
                    "props_file": props_name,
                    "output_file": output_name,
                }
            )
            writer.writerow(
                [
                    shot["shot_id"],
                    shot["start_s"],
                    shot["end_s"],
                    shot["start_frame"],
                    shot["end_frame"],
                    shot["duration_frames"],
                    props_name,
                    output_name,
                ]
            )
    write_json(out_dir / "manifest.json", manifest)
    return out_dir, len(shots)


def main(argv=None):
    args = parse_args(argv)
    bridge_path = Path(args.bridge).resolve()
    output = Path(args.out).resolve() if args.out else bridge_path.parent / "renders" / "remotion"
    try:
        output, count = generate(bridge_path, output, fps=args.fps, overwrite=args.overwrite)
    except (BridgeError, OSError) as error:
        print(f"bridge_shots: {error}", file=sys.stderr)
        return 1
    print(f"Wrote Remotion props for {count} shots to {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
