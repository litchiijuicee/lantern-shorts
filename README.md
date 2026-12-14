# Lantern Shorts

Lantern Shorts is an installable Claude Code and OpenCode skill for planning and rendering original animated fantasy shorts. It combines 2D character artwork with a procedural Three.js world and includes a Remotion pipeline for timed shots and final video output.

The style direction is luminous, storybook fantasy: open landscapes, soft atmospheric light, drifting particles, expressive silhouettes, and original characters and creatures. It is an original visual direction, not a recreation of a specific game. Reference artwork and audio are not included.

## What’s included

- Production packet scaffold with `STYLE_BIBLE.md`, script, shot list, audio plan, reference log, asset sheet, and visual/QC reports.
- Three.js browser preview with WebM recording.
- Remotion composition for 3D backgrounds, 2D character images, captions, and local audio.
- Scripts to prepare shot props, render stills, create storyboard sheets, merge shot clips, and check final renders.
- Offline Python tools for original ambient music and sound effects.

## Install the agent skill

Install directly from GitHub with the Skills CLI:

```powershell
npx skills add litchiijuicee/lantern-shorts
```

Select `lantern-shorts` and follow the installer prompts. Alternatively, clone the repository and copy the skill folder into a project:

```powershell
git clone https://github.com/litchiijuicee/lantern-shorts.git
Set-Location .\lantern-shorts

# Claude Code
Copy-Item -Recurse .\skills\lantern-shorts .\.claude\skills\lantern-shorts

# OpenCode
Copy-Item -Recurse .\skills\lantern-shorts .\.opencode\skills\lantern-shorts
```

OpenCode also discovers project skills in `.claude/skills` and `.agents/skills`. Restart or refresh the agent after installation.

## Requirements

- Node.js 20 or later for the renderer and JavaScript scripts.
- Python 3.10 or later for audio and production scripts.
- FFmpeg for joining clips; `ffprobe` for checking rendered video metadata.
- Remotion downloads its Chromium renderer the first time a still or video is rendered.

## Create a production project

From the cloned repository root:

```powershell
node .\skills\lantern-shorts\scripts\create-project.mjs --name moonlit-crossing --out .\skills\lantern-shorts\projects
```

Fill in the generated `STYLE_BIBLE.md`, `script.md`, `shots.csv`, and `bridge.json`. The packet also includes an audio plan, reference and asset logs, frame/sheet folders, and reports. Keep user-owned character images and audio inside the project, record their permissions, and do not add private references to this repository.

## Preview in the browser

```powershell
Set-Location .\skills\lantern-shorts\renderer
npm install
npm run dev
```

Open the local Vite URL, upload a transparent PNG character image and optional audio, then select **Record video** to save a browser-supported WebM preview. Uploaded files stay in browser memory and are not uploaded. Convert to MP4 locally with FFmpeg if needed:

```powershell
ffmpeg -i lantern-world-short.webm -c:v libx264 -pix_fmt yuv420p -c:a aac lantern-world-short.mp4
```

## Render with Remotion

Install renderer dependencies once with `npm install` from `skills/lantern-shorts/renderer` before rendering.

From the repository root, prepare shot props, render representative stills, and create an SVG storyboard sheet:

```powershell
python .\skills\lantern-shorts\scripts\bridge_shots.py --bridge .\skills\lantern-shorts\projects\moonlit-crossing\bridge.json
node .\skills\lantern-shorts\scripts\bridge-stills.mjs --bridge .\skills\lantern-shorts\projects\moonlit-crossing\bridge.json
python .\skills\lantern-shorts\scripts\sbs_sheet.py --frames .\skills\lantern-shorts\projects\moonlit-crossing\frames\stills --out .\skills\lantern-shorts\projects\moonlit-crossing\renders\storyboard.svg
```

Optionally open Remotion Studio in its own terminal to preview and scrub the composition:

```powershell
Set-Location .\skills\lantern-shorts\renderer
npm run remotion:studio
```

Render the full composition from the renderer folder, then run QA from the skill folder:

```powershell
Set-Location .\skills\lantern-shorts\renderer
npm run remotion:render -- ..\projects\moonlit-crossing\renders\final.mp4 --props ..\projects\moonlit-crossing\renders\remotion\full.props.json --public-dir ..\projects\moonlit-crossing
Set-Location ..
python .\scripts\short_qa.py --bridge .\projects\moonlit-crossing\bridge.json --render .\projects\moonlit-crossing\renders\final.mp4 --report .\projects\moonlit-crossing\reports\qc-report.md
```

For separate shot clips, render the generated `shot-NN.props.json` files, then merge compatible clips with `scripts/bridge_merge.py`. See the [production workflow](skills/lantern-shorts/references/production-workflow.md) for a PowerShell loop. Remotion has separate license eligibility terms; review [Remotion licensing](https://www.remotion.dev/docs/license/pricing) before commercial or automated use.

## Generate original audio

From `skills/lantern-shorts/`, create original ambience or sound effects. To mix them, create `projects/moonlit-crossing/cues.json` using the example in [audio/cues.md](skills/lantern-shorts/audio/cues.md), then run:

```powershell
python -m audio.music --seconds 24 --seed 17 --out .\projects\moonlit-crossing\audio\music.wav
python -m audio.sfx_gen --kind chime --out .\projects\moonlit-crossing\audio\chime.wav
python -m audio.timeline .\projects\moonlit-crossing\cues.json --out .\projects\moonlit-crossing\audio\mix.wav
```

These offline tools do not use supplied MP3 references. Use only original or rights-cleared audio.

### Optional ElevenLabs narration

Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in the current shell, then run from `skills/lantern-shorts/`:

```powershell
$env:ELEVENLABS_API_KEY = "your-key"
$env:ELEVENLABS_VOICE_ID = "your-voice-id"
node .\scripts\elevenlabs-tts.mjs --text "A small light drifted across the quiet valley." --out .\projects\moonlit-crossing\audio\narration.mp3
```

The script sends the narration text and voice ID to ElevenLabs; it does not print the API key. Keep credentials out of project files and logs.

## Tests

```powershell
Set-Location .\skills\lantern-shorts\renderer
npm run build
npm test

Set-Location ..\
python -m unittest discover -s scripts -p "test_*.py"
python -m unittest audio.test_audio
```

## Project layout

```text
skills/lantern-shorts/
  SKILL.md              Claude Code/OpenCode skill instructions
  audio/                Original procedural music, SFX, and mixing tools
  bridge/               Typed Three.js story, world, cast, and render pipeline
  references/           Creative rules, workflow, and bridge documentation
  renderer/             Browser preview and Remotion renderer
  scripts/              Project scaffold, shot/still/merge/QA tools, optional TTS
  templates/            Production packet, style bible, and script examples
```

## License and media rights

The code and written materials are MIT-licensed. Remotion has its own license terms. No supplied reference images, game assets, or MP3 recordings are included. Generated media and third-party artwork, voices, fonts, and audio remain subject to their respective rights and licenses.
