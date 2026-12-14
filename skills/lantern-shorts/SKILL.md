---
name: lantern-shorts
description: Plan and produce original short-form animated fantasy videos using 2D character artwork in a Three.js world. Use for shorts concepts, scripts, storyboards, shot plans, reference and asset sheets, optional narration, or video rendering.
license: MIT
compatibility: Claude Code and OpenCode; Node.js 20+ for scripts and renderer; Python 3.10+ for offline audio tools; browser recording requires MediaRecorder support.
metadata:
  category: animation
  version: "1.0.0"
---

# Lantern World Shorts

Turn a short premise into a production-ready, original animated short. The intended result is a 2D character composited into a simple 3D fantasy environment, with clear story beats, controlled camera motion, optional narration/music, and a reviewable handoff.

## Workflow

1. **Clarify the brief.** Establish audience, platform/aspect ratio, duration, premise, tone, dialogue level, deliverables, and whether the user wants a script, a rendered clip, or both. Use sensible defaults (vertical 9:16, 20-40 seconds, captions on, voice optional) when not specified.
2. **Check rights and references.** Ask which user-provided images/audio are approved for use. Keep references local, log their source and permitted use, and never scrape, redistribute, or remove watermarks from reference art. Treat reference audio as analysis-only unless the user confirms reuse rights; extract broad sonic attributes and create an original sound brief. See [creative-rules.md](references/creative-rules.md) and [audio-reference.md](references/audio-reference.md).
3. **Create original story materials.** Build a one-sentence hook, beginning-turn-payoff, concise dialogue or narration, visual beats, and a final emotional or comic button. Do not copy plot, characters, dialogue, exact costume design, locations, creatures, or signature compositions from a named work or creator. Translate references into broad attributes such as palette, silhouette, mood, and line weight, then make new designs.
4. **Build the production packet.** Create a project folder from `templates/project/` using `scripts/create-project.mjs`, then fill in `STYLE_BIBLE.md` as the visual/audio source of truth and:
   - `script.md` and `shots.csv` with timed action, framing, and transitions;
   - `audio-plan.md` for dialogue, music, ambience, captions, and credits, plus `reports/audio.md` for audio-reference notes and original sound direction;
   - `references.md` and `sheets/asset-sheet.csv` for provenance and usage permission;
   - `bridge.json` for renderer-ready scene data;
   - `frames/` for user-approved keyframes; `reports/` for context, characters, depth, grade, lighting, motion, outlines, textures, and final QC.
5. **Render a preview or short.** Run the Three.js browser renderer in `renderer/` for a quick continuous-shot WebM preview. For timed, multi-shot output, use the Remotion composition in `templates/sandbox_index_example.tsx`, which layers 2D character artwork over a declarative Three.js world. Generate per-shot props with `scripts/bridge_shots.py`, render stills with `scripts/bridge-stills.mjs`, and use Remotion to render the full composition or individual shot clips. See [renderer-bridge.md](references/renderer-bridge.md) for commands.
6. **Handle audio explicitly.** Use licensed/user-created audio or generate original ambient cues locally with `audio/music.py`, `audio/sfx_gen.py`, and `audio/timeline.py`. Reference recordings remain analysis-only; see `audio/cues.md` for the local workflow. Ask before generating narration. For ElevenLabs, use `scripts/elevenlabs-tts.mjs`; tell the user that narration text and voice ID are sent to ElevenLabs. Keep API keys in environment variables; never place them in project files or logs.
7. **Review and hand off.** Verify timing, readable framing, audio/caption alignment, source/permission notes, and the exported file. Report exact output paths, format, any browser limitations, and remaining manual editing steps. Do not claim a clip was rendered if only a plan or storyboard exists.

## Renderer setup

```powershell
Set-Location <skill-directory>\renderer
npm install
npm run dev
```

Remotion is installed with the renderer dependencies. Use `npm run remotion:studio` to preview and scrub the example composition. The Remotion license has separate eligibility terms; review [Remotion licensing](https://www.remotion.dev/docs/license/pricing) before commercial use or automated rendering.

## Output quality rules

- Keep the story legible with one central idea, a visual change every few seconds, and a clear ending.
- Use a small palette, soft atmospheric lighting, gentle environmental motion, and strong character/background separation.
- Keep the character artwork 2D; use the 3D scene for depth, environment, lights, particles, and camera composition.
- Design captions for mobile safe areas and high contrast; the renderer includes an optional persistent on-screen caption, while timed subtitle cues belong in `audio-plan.md` and the shot list.
- Prefer original, stylized natural forms over recognizable game maps, icons, UI, creatures, or assets.
- Treat user-local reference images as private inputs. Do not copy them into the GitHub skill package or publish them in generated examples.

See [production-workflow.md](references/production-workflow.md) for packet details and [renderer-bridge.md](references/renderer-bridge.md) for the bridge format.
