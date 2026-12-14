# Renderer bridge contract

`bridge.json` is the handoff from story planning to the included starter renderer or another renderer. Keep it portable JSON with no executable code, credentials, or remote asset URLs.

Top-level fields:

- `schema_version`: currently `"1.0"`.
- `title`: short title displayed in the preview.
- `duration_seconds`: target runtime, from 3 to 90 seconds in the starter renderer.
- `aspect_ratio`: `"9:16"`, `"16:9"`, or `"1:1"`.
- `environment`: original scene preset identifier (`"dawn-meadow"`, `"moonlit-coast"`, or `"cloud-garden"`).
- `character`: optional local image path and display height. Image files must remain inside the project and be approved for use.
- `audio`: optional local audio path; user controls whether it is included.
- `shots`: ordered shot records with `start_s`, `end_s`, `camera`, `action`, and optional `caption`.

The starter renderer is intentionally a single-shot preview tool. It reads the basic title, duration, environment, character, and audio fields; the ordered `shots` array is for the production packet and future multi-shot assembly. Unsupported fields must be preserved in the project packet rather than silently discarded.

## TypeScript scene bridge

The optional `bridge/` TypeScript modules provide a typed scene pipeline for multi-shot or custom renderer work:

- `Bridge.tsx` exports a React component and `BridgeController` for mounting and controlling a canvas renderer.
- `story.ts` validates project story data and resolves the active shot.
- `build.ts`, `world.ts`, `cast.ts`, and `lights.ts` assemble the Three.js scene.
- `toon.ts`, `cardshade.ts`, `shade.ts`, and `paint.ts` create original materials and procedural surface texture.
- `ink.ts`, `lensblur.ts`, and `grade.ts` provide outline, subtle lens-softening, and color-grade passes.

The bridge reads local story data and user-approved local image paths. It uses React for the optional component and Three.js for rendering. Run `npm run typecheck` from `renderer/` to type-check the bridge; `npm run build` runs that check before building the starter UI.

```ts
import { mountBridge } from "./Bridge";

const bridge = await mountBridge(canvasElement, projectBridgeJson);
// The bridge animates from the story timeline until disposed.
bridge.dispose();
```
