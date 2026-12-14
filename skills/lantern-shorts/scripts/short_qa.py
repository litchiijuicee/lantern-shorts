#!/usr/bin/env python3
import argparse
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path, PurePosixPath, PureWindowsPath
from urllib.parse import urlsplit

from bridge_utils import BridgeError, normalize_shots, read_bridge


ENVIRONMENTS = {"dawn-meadow", "moonlit-coast", "cloud-garden"}
ASPECTS = {"9:16", "16:9", "1:1"}
PACKET_FILES = (
    "script.md",
    "shots.csv",
    "audio-plan.md",
    "references.md",
    "reports/CONTEXT.md",
    "reports/characters.md",
    "reports/depth.md",
    "reports/grade.md",
    "reports/lighting.md",
    "reports/motion.md",
    "reports/outlines.md",
    "reports/textures.md",
    "reports/qc-report.md",
)


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Check a short's bridge, local assets, project packet, and optional render."
    )
    parser.add_argument("--bridge", required=True, help="Path to the project's bridge.json")
    parser.add_argument("--render", help="Optional rendered video to inspect with ffprobe")
    parser.add_argument("--ffprobe", default="ffprobe", help="ffprobe executable (default: ffprobe)")
    parser.add_argument("--report", help="Optional Markdown path for the QA report")
    return parser.parse_args(argv)


def add_asset_check(messages, project_dir, bridge, section, key):
    record = bridge.get(section, {})
    if record is None:
        return
    if not isinstance(record, dict):
        messages.append(("ERROR", f"{section} must be a JSON object."))
        return
    asset = record.get(key, "")
    if not asset:
        return
    if not isinstance(asset, str):
        messages.append(("ERROR", f"{section}.{key} must be a local relative path."))
        return
    if urlsplit(asset).scheme or PureWindowsPath(asset).is_absolute():
        messages.append(("ERROR", f"{section}.{key} must not be a URL or absolute path: {asset}"))
        return
    normalized = asset.replace("\\", "/")
    pure_path = PurePosixPath(normalized)
    if pure_path.is_absolute() or ".." in pure_path.parts:
        messages.append(("ERROR", f"{section}.{key} escapes the project folder: {asset}"))
        return
    candidate = (project_dir / Path(*pure_path.parts)).resolve()
    try:
        candidate.relative_to(project_dir.resolve())
    except ValueError:
        messages.append(("ERROR", f"{section}.{key} escapes the project folder: {asset}"))
        return
    if not candidate.is_file():
        messages.append(("ERROR", f"Missing local asset for {section}.{key}: {candidate}"))


def check_render(render_path, bridge, ffprobe):
    messages = []
    expected_duration = bridge.get("duration_seconds")
    expected_aspect = bridge.get("aspect_ratio")
    if (
        isinstance(expected_duration, bool)
        or not isinstance(expected_duration, (int, float))
        or not math.isfinite(expected_duration)
        or expected_duration <= 0
    ):
        return [("ERROR", "Cannot check render: bridge duration_seconds is invalid.")]
    if expected_aspect not in ASPECTS:
        return [("ERROR", "Cannot check render: bridge aspect_ratio is invalid.")]
    render_path = Path(render_path).resolve()
    if not render_path.is_file():
        return [("ERROR", f"Rendered video not found: {render_path}")]
    executable = shutil.which(ffprobe)
    if executable is None and Path(ffprobe).is_file():
        executable = str(Path(ffprobe).resolve())
    if executable is None:
        return [("ERROR", f"ffprobe executable not found: {ffprobe}. Install FFmpeg or pass --ffprobe.")]
    command = [
        executable,
        "-v",
        "error",
        "-show_entries",
        "format=duration:stream=codec_type,width,height",
        "-of",
        "json",
        str(render_path),
    ]
    try:
        result = subprocess.run(command, capture_output=True, text=True, check=False)
    except OSError as error:
        return [("ERROR", f"Could not start ffprobe: {error}")]
    if result.returncode != 0:
        details = result.stderr.strip() or "no diagnostic output"
        return [("ERROR", f"ffprobe could not inspect {render_path}: {details}")]
    try:
        metadata = json.loads(result.stdout)
        actual_duration = float(metadata["format"]["duration"])
        video = next(
            stream for stream in metadata.get("streams", [])
            if stream.get("codec_type") == "video"
        )
        width = int(video["width"])
        height = int(video["height"])
    except (KeyError, StopIteration, TypeError, ValueError, json.JSONDecodeError) as error:
        return [("ERROR", f"ffprobe returned incomplete video metadata: {error}")]

    expected_duration = float(expected_duration)
    if not math.isfinite(actual_duration) or abs(actual_duration - expected_duration) > max(
        0.5, 1 / 30
    ):
        messages.append(
            (
                "ERROR",
                f"Render duration is {actual_duration:.2f}s; expected about {expected_duration:.2f}s.",
            )
        )
    expected_ratio = {
        "9:16": 9 / 16,
        "16:9": 16 / 9,
        "1:1": 1,
    }.get(expected_aspect)
    if width <= 0 or height <= 0 or expected_ratio is None:
        messages.append(("ERROR", "Render has invalid dimensions or an unsupported bridge aspect ratio."))
    elif abs(width / height - expected_ratio) > expected_ratio * 0.02:
        messages.append(
            (
                "ERROR",
                f"Render dimensions {width}x{height} do not match {expected_aspect}.",
            )
        )
    else:
        messages.append(("PASS", f"Render is {width}x{height}, {actual_duration:.2f}s."))

    audio = bridge.get("audio", {})
    audio_requested = isinstance(audio, dict) and bool(audio.get("file"))
    has_audio = any(
        stream.get("codec_type") == "audio" for stream in metadata.get("streams", [])
    )
    if audio_requested and not has_audio:
        messages.append(("ERROR", "Bridge specifies an audio file, but the render has no audio stream."))
    elif has_audio:
        messages.append(("PASS", "Render contains an audio stream."))
    return messages


def run_qa(bridge_path, render_path=None, ffprobe="ffprobe"):
    messages = []
    try:
        bridge, resolved_bridge_path = read_bridge(bridge_path)
    except BridgeError as error:
        return [("ERROR", str(error))]
    project_dir = resolved_bridge_path.parent

    if bridge.get("schema_version") != "1.0":
        messages.append(("ERROR", "schema_version must be \"1.0\"."))
    if not isinstance(bridge.get("title"), str) or not bridge["title"].strip():
        messages.append(("ERROR", "title must be a non-empty string."))
    if bridge.get("aspect_ratio") not in ASPECTS:
        messages.append(("ERROR", f"aspect_ratio must be one of {', '.join(sorted(ASPECTS))}."))
    if bridge.get("environment") not in ENVIRONMENTS:
        messages.append(("ERROR", f"environment must be one of {', '.join(sorted(ENVIRONMENTS))}."))

    try:
        shots = normalize_shots(bridge, require_complete=True)
        messages.append(("PASS", f"{len(shots)} shots cover the full {bridge['duration_seconds']}s timeline."))
        for index, shot in enumerate(shots, start=1):
            caption = shot["shot"].get("caption", "")
            if caption and shot["end_s"] - shot["start_s"] < 1:
                messages.append(("WARN", f"Shot {index} caption may be too brief to read."))
    except BridgeError as error:
        messages.append(("ERROR", str(error)))

    add_asset_check(messages, project_dir, bridge, "character", "image")
    add_asset_check(messages, project_dir, bridge, "audio", "file")

    missing_packet_files = [
        name for name in PACKET_FILES if not (project_dir / name).is_file()
    ]
    if missing_packet_files:
        messages.append(
            (
                "WARN",
                "Production packet is missing: " + ", ".join(missing_packet_files),
            )
        )
    else:
        messages.append(("PASS", "Script, shot list, audio plan, references, and reports are present."))

    if render_path:
        messages.extend(check_render(render_path, bridge, ffprobe))
    else:
        messages.append(("WARN", "No --render supplied; encoded video checks were skipped."))
    return messages


def write_report(path, bridge_path, messages):
    errors = [message for level, message in messages if level == "ERROR"]
    status = "FAIL" if errors else "PASS"
    lines = [
        "# Short QA Report",
        "",
        f"- **Status:** {status}",
        f"- **Bridge:** `{Path(bridge_path).resolve()}`",
        "",
        "## Checks",
        "",
    ]
    for level, message in messages:
        lines.append(f"- **{level}:** {message}")
    lines.append("")
    output = Path(path).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(lines), encoding="utf-8")
    return output


def main(argv=None):
    args = parse_args(argv)
    messages = run_qa(args.bridge, render_path=args.render, ffprobe=args.ffprobe)
    for level, message in messages:
        print(f"{level}: {message}")
    if args.report:
        try:
            report_path = write_report(args.report, args.bridge, messages)
        except OSError as error:
            print(f"short_qa: cannot write report: {error}", file=sys.stderr)
            return 1
        print(f"Report: {report_path}")
    errors = sum(level == "ERROR" for level, _ in messages)
    print(f"QA {'FAIL' if errors else 'PASS'} ({errors} errors, {sum(level == 'WARN' for level, _ in messages)} warnings)")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
