from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from .dsp import peak, read_wav, silence, write_wav
from .mix import MixItem, mix_tracks
from .music import generate_ambient
from .sfx import make_sfx
from .timeline import render_timeline


class AudioToolsTests(unittest.TestCase):
    def test_generators_produce_bounded_stereo_audio(self) -> None:
        ambient = generate_ambient(0.35, sample_rate=8000, seed=4)
        chime = make_sfx("chime", 0.4, sample_rate=8000, seed=4)
        short_chime = make_sfx("chime", 0.1, sample_rate=8000, seed=4)
        self.assertEqual(len(ambient.channels), 2)
        self.assertEqual(ambient.frames, 2800)
        self.assertGreater(peak(ambient), 0)
        self.assertLessEqual(peak(ambient), 1)
        self.assertGreater(peak(chime), 0)
        self.assertLessEqual(peak(chime), 1)
        self.assertGreater(peak(short_chime), 0)

    def test_wav_round_trip_and_mix_resampling(self) -> None:
        source = generate_ambient(0.25, sample_rate=8000, seed=8)
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "ambience.wav"
            write_wav(path, source)
            decoded = read_wav(path)
            output = mix_tracks([MixItem(decoded)], 0.3, sample_rate=12000)
        self.assertEqual(decoded.sample_rate, 8000)
        self.assertEqual(output.sample_rate, 12000)
        self.assertEqual(output.frames, 3600)
        self.assertLessEqual(peak(output), 0.901)

    def test_timeline_renders_local_wav_and_rejects_path_escape(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            write_wav(root / "tone.wav", make_sfx("pulse", 0.3, sample_rate=8000))
            cue_file = root / "cues.json"
            cue_file.write_text(
                json.dumps(
                    {
                        "schema_version": "1.0",
                        "duration_seconds": 0.5,
                        "sample_rate": 8000,
                        "tracks": [{"file": "tone.wav", "start_seconds": 0.1}],
                    }
                ),
                encoding="utf-8",
            )
            mixed, _ = render_timeline(cue_file)
            self.assertEqual(mixed.frames, 4000)
            self.assertGreater(peak(mixed), 0)

            cue_file.write_text(
                json.dumps(
                    {
                        "schema_version": "1.0",
                        "duration_seconds": 0.5,
                        "tracks": [{"file": "../outside.wav"}],
                    }
                ),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "stay inside"):
                render_timeline(cue_file)


if __name__ == "__main__":
    unittest.main()
