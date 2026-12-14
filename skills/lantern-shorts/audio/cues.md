# Audio cues and timeline

The audio tools generate original procedural ambience and effects locally with Python's standard library. They do not use or transform supplied MP3 reference recordings. Use `audio-reference.md` for analysis-only reference rules and `reports/audio.md` for the private listening notes and approved sound brief.

## Generate original source cues

Run commands from the skill directory with Python 3.10 or later:

```powershell
python -m audio.music --seconds 24 --seed 17 --out .\projects\moonlit-crossing\audio\music.wav
python -m audio.sfx_gen --kind chime --seed 29 --out .\projects\moonlit-crossing\audio\chime.wav
python -m audio.sfx_gen --kind wind --seconds 8 --out .\projects\moonlit-crossing\audio\wind.wav
```

Available effects are `chime`, `wisp`, `wind`, and `pulse`. Seeds make the procedural output repeatable; change the seed to explore an original variation. Keep source layers separate until the timing and balance are approved.

## Assemble a project mix

Create `cues.json` in the project root. Paths are relative to that file and must point to local, uncompressed 16-bit mono or stereo WAV files:

```json
{
  "schema_version": "1.0",
  "duration_seconds": 24,
  "sample_rate": 44100,
  "target_peak": 0.9,
  "tracks": [
    { "file": "audio/music.wav", "start_seconds": 0, "gain": 0.55, "pan": 0 },
    { "file": "audio/wind.wav", "start_seconds": 0, "gain": 0.3, "pan": -0.2 },
    { "file": "audio/chime.wav", "start_seconds": 7.5, "gain": 0.45, "pan": 0.25 }
  ]
}
```

Then run from the skill directory:

```powershell
python -m audio.timeline .\projects\moonlit-crossing\cues.json --out .\projects\moonlit-crossing\audio\mix.wav
```

`timeline.py` validates cue paths, resamples supported WAV tracks, mixes to stereo, and applies a peak ceiling. Convert any licensed source audio to local WAV before mixing; the timeline does not accept MP3 files or remote URLs.

## Limits and rights

- Maximum generated timeline: 180 seconds; maximum audio sample rate: 96 kHz.
- Music and effects are starting points, not a finished score. Review timing, dynamics, and mix on headphones and speakers.
- Do not recreate recognizable melodies, hooks, chord progressions, arrangements, or distinctive recording details from reference tracks.
- Only include audio you created, licensed, or have permission to publish. Keep reference recordings local and out of the mix unless reuse rights are confirmed.
