# Production workflow

## Project packet

Create one folder per short:

```text
project-name/
  STYLE_BIBLE.md
  script.md
  shots.csv
  audio-plan.md
  references.md
  bridge.json
  frames/
  sheets/
    asset-sheet.csv
  reports/
    CONTEXT.md
    characters.md
    depth.md
    grade.md
    lighting.md
    motion.md
    outlines.md
    textures.md
    audio.md
    qc-report.md
  audio/
  renders/
```

## Script and edit rhythm

For a vertical short, open with a readable image or question in the first two seconds. Use a simple setup, one turn, and a payoff. Keep each spoken line short enough to caption; plan pauses for visual action. Use time ranges that add up to the target length and avoid cuts that interrupt a gesture or sentence.

## Shot list fields

`shots.csv` uses `shot_id,start_s,end_s,location,character_action,camera,visual_beat,dialogue_or_vo,caption,transition`. Use seconds with decimal values. Keep a clean copy of source art separate from generated frames.

## Audio plan

Record source, license/permission, and intended use for each voice, music, and sound effect. Specify dialogue/narration, ambience, music, and caption timing as separate layers. Keep private audio references analysis-only and use `reports/audio.md` to document broad observations and an original sound brief. Narration is optional. Do not clone a real person's voice without clear permission.

## Review checklist

- Context, character, depth, grade, lighting, motion, outline, texture, and audio reports agree on one original direction.
- The style bible is the source of truth for palette, lighting, silhouettes, motion, typography, and original sound direction.
- Hook, turning point, and ending are understandable without explanatory notes.
- Total shot duration matches the intended clip length; all captions fit on screen and stay within safe areas.
- 2D sprite is visible against the 3D background; edges and proportions remain intact.
- Camera and background motion are gentle and do not distract from the story.
- Audio is audible, peaks do not clip, and captions match the final voice track.
- Every image/audio/font has a recorded source and permission status.
- Render path, codec, resolution, and any manual post-production are listed in the report.

## Remotion render path

From the skill folder, generate full-story and per-shot Remotion props:

```powershell
python .\scripts\bridge_shots.py --bridge .\projects\moonlit-crossing\bridge.json
node .\scripts\bridge-stills.mjs --bridge .\projects\moonlit-crossing\bridge.json
python .\scripts\sbs_sheet.py --frames .\projects\moonlit-crossing\frames\stills --out .\projects\moonlit-crossing\renders\storyboard.svg
```

Render the full composition from `renderer/` so user-approved local assets resolve from the project directory:

```powershell
Set-Location .\renderer
npm run remotion:render -- ..\projects\moonlit-crossing\renders\final.mp4 --props ..\projects\moonlit-crossing\renders\remotion\full.props.json --public-dir ..\projects\moonlit-crossing
```

For separate shot clips, use the generated manifest to render each `shot-NN.props.json` to its matching MP4, then join clips that share codec, dimensions, frame rate, and stream layout:

```powershell
Set-Location .\renderer
New-Item -ItemType Directory -Force ..\projects\moonlit-crossing\renders\shots | Out-Null
$renderRoot = '..\projects\moonlit-crossing\renders'
$projectRoot = '..\projects\moonlit-crossing'
$shotManifest = Get-Content (Join-Path $renderRoot 'remotion\manifest.json') -Raw | ConvertFrom-Json
foreach ($shot in $shotManifest.shots) {
    $output = Join-Path (Join-Path $renderRoot 'shots') $shot.output_file
    $props = Join-Path (Join-Path $renderRoot 'remotion') $shot.props_file
    npm run remotion:render -- $output --props $props --public-dir $projectRoot
    if ($LASTEXITCODE -ne 0) { throw "Remotion failed for $($shot.shot_id)" }
}
Set-Location ..
python .\scripts\bridge_merge.py --bridge .\projects\moonlit-crossing\bridge.json --clips .\projects\moonlit-crossing\renders\shots --out .\projects\moonlit-crossing\renders\final.mp4
python .\scripts\short_qa.py --bridge .\projects\moonlit-crossing\bridge.json --render .\projects\moonlit-crossing\renders\final.mp4 --report .\projects\moonlit-crossing\reports\qc-report.md
```

`bridge_merge.py` requires FFmpeg on `PATH`. `short_qa.py` checks the bridge and local asset paths without external tools; passing `--render` additionally requires `ffprobe`. `sbs_sheet.py` writes a self-contained SVG and uses only the Python standard library.

## Handoff

Deliver the rendered file plus script, shot list, asset sheet, reference log, relevant visual reports, and QC report. If rendering is not possible in the current environment, deliver the production packet and state that no video file was produced.
