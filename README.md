# Lantern World Shorts

An open, portable agent skill for planning and rendering original short-form fantasy animations. It combines user-provided 2D character art with a lightweight Three.js world, then helps organize scripts, shots, audio, references, review sheets, and delivery reports.

The visual brief is atmospheric rather than a recreation of a particular game: soft light, drifting motes, open landscapes, expressive silhouettes, and original cloaked travelers and creatures. No game assets or supplied reference artwork are bundled.

## Install

### Claude Code

Copy `skills/lantern-shorts` into the project or personal skills directory:

```powershell
# Project install (run from your project root after cloning this repository)
Copy-Item -Recurse .\skills\lantern-shorts .\.claude\skills\lantern-shorts

# Or personal install
Copy-Item -Recurse .\skills\lantern-shorts "$HOME\.claude\skills\lantern-shorts"
```

### OpenCode

OpenCode discovers project skills in `.opencode/skills`, `.claude/skills`, and `.agents/skills`. The Claude Code project install above therefore works in both clients. Or use:

```powershell
Copy-Item -Recurse .\skills\lantern-shorts .\.opencode\skills\lantern-shorts
```

Restart or refresh the agent after installing. The skill is named `lantern-shorts`.

### GitHub skill installer

The repository is arranged as a standard skill directory with `SKILL.md` and supporting files. Clone it, then use the Vercel Skills CLI and select `lantern-shorts` when prompted:

```powershell
git clone https://github.com/your-github-user/your-repo.git
Set-Location .\your-repo
npx skills add your-github-user/your-repo
```

Replace the example GitHub path with the published repository. Verify the destination shown by the installer before confirming. You can also use the manual copy steps above.

## Start the renderer

```powershell
Set-Location .\skills\lantern-shorts\renderer
npm install
npm run dev
```

Open the local URL Vite prints. Upload a transparent PNG character image and optional audio file, add a title and optional on-screen caption, choose the clip length, then select **Record video**. The browser exports WebM. MP4 conversion is optional and can be done locally with FFmpeg:

```powershell
ffmpeg -i lantern-world-short.webm -c:v libx264 -pix_fmt yuv420p -c:a aac lantern-world-short.mp4
```

No sample character artwork is included. Only use character images and audio you created, licensed, or have permission to use. The browser renderer keeps uploaded files in memory and does not upload them.

## Render with Remotion

The Remotion composition renders the bridge manifest as a timed short with a 3D Three.js environment and an optional 2D character image. Create full-story and per-shot props from the skill folder:

```powershell
python .\skills\lantern-shorts\scripts\bridge_shots.py --bridge .\skills\lantern-shorts\projects\moonlit-crossing\bridge.json
node .\skills\lantern-shorts\scripts\bridge-stills.mjs --bridge .\skills\lantern-shorts\projects\moonlit-crossing\bridge.json
python .\skills\lantern-shorts\scripts\sbs_sheet.py --frames .\skills\lantern-shorts\projects\moonlit-crossing\frames\stills --out .\skills\lantern-shorts\projects\moonlit-crossing\renders\storyboard.svg
```

Render the full composition from the renderer directory:

```powershell
Set-Location .\skills\lantern-shorts\renderer
npm run remotion:studio
npm run remotion:render -- ..\projects\moonlit-crossing\renders\final.mp4 --props ..\projects\moonlit-crossing\renders\remotion\full.props.json --public-dir ..\projects\moonlit-crossing
```

For per-shot clips, use the generated `shot-NN.props.json` files as `--props`, render to matching `shot-NN.mp4` paths under `renders/shots`, then return to the skill folder and join them:

```powershell
Set-Location ..
python .\scripts\bridge_merge.py --bridge .\projects\moonlit-crossing\bridge.json --clips .\projects\moonlit-crossing\renders\shots --out .\projects\moonlit-crossing\renders\final.mp4
python .\scripts\short_qa.py --bridge .\projects\moonlit-crossing\bridge.json --render .\projects\moonlit-crossing\renders\final.mp4 --report .\projects\moonlit-crossing\reports\qc-report.md
```

`bridge_merge.py` needs FFmpeg; encoded render checks in `short_qa.py` need `ffprobe`. Remotion's license is separate from this skill's MIT license; check [current Remotion license terms](https://www.remotion.dev/docs/license/pricing) before commercial use or automated rendering.

## Create a production folder

From the skill directory:

```powershell
node .\scripts\create-project.mjs --name moonlit-crossing --out .\projects
```

The scaffold includes `STYLE_BIBLE.md`, a script, shot list, audio plan, reference log, asset sheet, frame folder, renderer bridge manifest, and reports for context, characters, depth, color grade, lighting, motion, outlines, textures, audio direction, and final QC.

## Generate original audio locally

Python 3.10 or later is required. From the skill directory, generate an original ambient bed or sound effects, then assemble local WAV cues using the example in `audio/cues.md`:

```powershell
python -m audio.music --seconds 24 --seed 17 --out .\projects\moonlit-crossing\audio\music.wav
python -m audio.sfx_gen --kind chime --out .\projects\moonlit-crossing\audio\chime.wav
python -m audio.timeline .\projects\moonlit-crossing\cues.json --out .\projects\moonlit-crossing\audio\mix.wav
```

These are offline procedural tools. They do not consume the supplied MP3 references; keep those local and create a distinctly original sound.

Run the audio unit tests from the skill directory with `python -m unittest audio.test_audio`.

## Optional ElevenLabs narration

Install Node.js 20 or later. Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in the current shell, then run:

```powershell
$env:ELEVENLABS_API_KEY = "your-key"
$env:ELEVENLABS_VOICE_ID = "your-voice-id"
node .\scripts\elevenlabs-tts.mjs --text "A small light drifted across the quiet valley." --out .\projects\moonlit-crossing\audio\narration.mp3
```

The script sends the text and selected voice ID to ElevenLabs to synthesize speech. It does not read or print the API key. Voice generation is optional; do not commit keys or generated audio without the needed rights.

## Repository map

```text
skills/lantern-shorts/
  SKILL.md
  references/       creative rules, workflow, and renderer bridge contract
  templates/        reusable production documents
  scripts/          project scaffold and optional ElevenLabs TTS
  audio/            original procedural ambience, effects, and local mixing tools
  bridge/           typed Three.js story, world, cast, and render pipeline
  renderer/         Three.js browser preview plus Remotion CLI/composition
```

## License

The code and written materials are MIT-licensed. Third-party reference images, character art, voices, and generated media are not included and remain subject to their own rights and licenses.
