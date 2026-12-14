#!/usr/bin/env python3
import argparse
import base64
import html
import math
import struct
import sys
from pathlib import Path


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Create a self-contained SVG contact sheet from Remotion PNG stills."
    )
    parser.add_argument("--frames", required=True, help="Folder containing PNG stills")
    parser.add_argument("--out", required=True, help="Output SVG file")
    parser.add_argument("--columns", type=int, default=2, help="Number of columns (default: 2)")
    return parser.parse_args(argv)


def png_dimensions(path):
    data = path.read_bytes()
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError(f"Not a valid PNG image: {path}")
    return struct.unpack(">II", data[16:24])


def build_sheet(image_paths, columns=2):
    if columns < 1 or columns > 8:
        raise ValueError("Columns must be from 1 to 8.")
    if not image_paths:
        raise ValueError("No PNG stills found.")

    card_width = 380
    card_height = 650
    image_width = 340
    image_height = 590
    rows = math.ceil(len(image_paths) / columns)
    sheet_width = columns * card_width
    sheet_height = rows * card_height
    elements = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{sheet_width}" height="{sheet_height}" viewBox="0 0 {sheet_width} {sheet_height}">',
        '<rect width="100%" height="100%" fill="#172333"/>',
    ]

    for index, image_path in enumerate(image_paths):
        width, height = png_dimensions(image_path)
        col = index % columns
        row = index // columns
        x = col * card_width
        y = row * card_height
        scale = min(image_width / width, image_height / height)
        rendered_width = width * scale
        rendered_height = height * scale
        image_x = x + (card_width - rendered_width) / 2
        image_y = y + 36 + (image_height - rendered_height) / 2
        encoded = base64.b64encode(image_path.read_bytes()).decode("ascii")
        label = html.escape(image_path.stem)
        elements.append(
            f'<rect x="{x + 8}" y="{y + 8}" width="{card_width - 16}" height="{card_height - 16}" rx="14" fill="#26394c"/>'
        )
        elements.append(
            f'<text x="{x + 20}" y="{y + 31}" fill="#f3ead8" font-family="sans-serif" font-size="16">{label}</text>'
        )
        elements.append(
            f'<image x="{image_x:.2f}" y="{image_y:.2f}" width="{rendered_width:.2f}" height="{rendered_height:.2f}" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,{encoded}"/>'
        )
    elements.append("</svg>")
    return "\n".join(elements) + "\n"


def main(argv=None):
    args = parse_args(argv)
    if args.columns < 1 or args.columns > 8:
        print("sbs_sheet: Columns must be from 1 to 8.", file=sys.stderr)
        return 1
    frames_dir = Path(args.frames).resolve()
    if not frames_dir.is_dir():
        print(f"sbs_sheet: Frames folder not found: {frames_dir}", file=sys.stderr)
        return 1
    image_paths = sorted(frames_dir.glob("*.png"))
    try:
        svg = build_sheet(image_paths, columns=args.columns)
        output = Path(args.out).resolve()
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(svg, encoding="utf-8")
    except (OSError, ValueError) as error:
        print(f"sbs_sheet: {error}", file=sys.stderr)
        return 1
    print(f"Wrote {len(image_paths)} frames to {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
