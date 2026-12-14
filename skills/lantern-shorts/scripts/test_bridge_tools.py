import base64
import binascii
import json
import struct
import tempfile
import unittest
import zlib
from pathlib import Path

from bridge_merge import ffconcat_quote
from bridge_shots import generate
from bridge_utils import BridgeError, normalize_shots
from sbs_sheet import build_sheet
from short_qa import run_qa


def sample_bridge():
    return {
        "schema_version": "1.0",
        "title": "Small Light",
        "duration_seconds": 4,
        "aspect_ratio": "9:16",
        "environment": "dawn-meadow",
        "character": {"image": ""},
        "audio": {"file": ""},
        "shots": [
            {"start_s": 0, "end_s": 2, "caption": "A first light."},
            {"start_s": 2, "end_s": 4, "caption": "A new path."},
        ],
    }


def png_chunk(kind, data):
    return (
        struct.pack(">I", len(data))
        + kind
        + data
        + struct.pack(">I", binascii.crc32(kind + data) & 0xFFFFFFFF)
    )


def tiny_png():
    header = struct.pack(">IIBBBBB", 1, 1, 8, 6, 0, 0, 0)
    pixels = zlib.compress(b"\x00\xff\xff\xff\xff")
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", header)
        + png_chunk(b"IDAT", pixels)
        + png_chunk(b"IEND", b"")
    )


class BridgeToolsTests(unittest.TestCase):
    def test_shot_props_and_manifest_use_exclusive_end_frames(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            bridge_path = root / "bridge.json"
            bridge_path.write_text(json.dumps(sample_bridge()), encoding="utf-8")
            output, count = generate(bridge_path, root / "renders")

            self.assertEqual(count, 2)
            first = json.loads((output / "shot-01.props.json").read_text(encoding="utf-8"))
            second = json.loads((output / "shot-02.props.json").read_text(encoding="utf-8"))
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(first["selectedShotIndex"], 0)
            self.assertEqual(second["selectedShotIndex"], 1)
            self.assertEqual(manifest["shots"][0]["end_frame_exclusive"], 60)
            self.assertTrue((output / "full.props.json").is_file())
            self.assertEqual((output / "shots.csv").read_text(encoding="utf-8").count("\n"), 3)

    def test_refuses_to_replace_generated_shot_props_without_flag(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            bridge_path = root / "bridge.json"
            bridge_path.write_text(json.dumps(sample_bridge()), encoding="utf-8")
            output = root / "renders"
            generate(bridge_path, output)
            with self.assertRaisesRegex(BridgeError, "already exist"):
                generate(bridge_path, output)
            generate(bridge_path, output, overwrite=True)

    def test_timeline_rejects_gaps_and_overlaps(self):
        bridge = sample_bridge()
        bridge["shots"][1]["start_s"] = 2.5
        with self.assertRaisesRegex(BridgeError, "gap"):
            normalize_shots(bridge)
        bridge["shots"][1]["start_s"] = 1.5
        with self.assertRaisesRegex(BridgeError, "overlaps"):
            normalize_shots(bridge)

    def test_contact_sheet_embeds_valid_png_and_escapes_labels(self):
        with tempfile.TemporaryDirectory() as temporary:
            image = Path(temporary) / "shot&name.png"
            image.write_bytes(tiny_png())
            svg = build_sheet([image], columns=1)
            self.assertIn("data:image/png;base64,", svg)
            self.assertIn("shot&amp;name", svg)
            self.assertIn(base64.b64encode(tiny_png()).decode("ascii"), svg)

    def test_qa_reports_asset_path_traversal_and_missing_ffprobe(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            bridge = sample_bridge()
            bridge["character"]["image"] = "../private.png"
            bridge_path = root / "bridge.json"
            bridge_path.write_text(json.dumps(bridge), encoding="utf-8")
            messages = run_qa(bridge_path)
            self.assertTrue(any("escapes the project folder" in message for _, message in messages))

            fake_render = root / "short.mp4"
            fake_render.touch()
            render_messages = run_qa(bridge_path, fake_render, ffprobe="not-an-ffprobe")
            self.assertTrue(any("ffprobe executable not found" in message for _, message in render_messages))

    def test_qa_passes_a_valid_bridge_without_requiring_optional_render(self):
        with tempfile.TemporaryDirectory() as temporary:
            bridge_path = Path(temporary) / "bridge.json"
            bridge_path.write_text(json.dumps(sample_bridge()), encoding="utf-8")
            messages = run_qa(bridge_path)
            self.assertFalse(any(level == "ERROR" for level, _ in messages))
            self.assertTrue(any("cover the full" in message for _, message in messages))

    def test_ffconcat_escapes_apostrophes_in_absolute_paths(self):
        path = Path("C:/film/creator's clip.mp4")
        self.assertIn("'\\''", ffconcat_quote(path))


if __name__ == "__main__":
    unittest.main()
