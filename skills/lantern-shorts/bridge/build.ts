import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";

import { createCastMember } from "./cast";
import { createGradePass } from "./grade";
import { createInkPass } from "./ink";
import { createLensBlurPass } from "./lensblur";
import { installLights } from "./lights";
import { activeShotAt, parseStoryConfig, storyTime } from "./story";
import { createWorld } from "./world";

export interface BuiltBridge {
  render(seconds: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export async function buildBridge(canvas: HTMLCanvasElement, input: unknown): Promise<BuiltBridge> {
  const story = parseStoryConfig(input);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const world = createWorld(story.environment);
  const background = new THREE.Color(
    story.environment === "moonlit-coast"
      ? 0x4c6886
      : story.environment === "cloud-garden"
        ? 0xb7bdd5
        : 0x9bc4d2,
  );
  scene.background = background;
  scene.fog = new THREE.Fog(background, 15, 42);
  scene.add(world.group);
  installLights(scene, story.environment);

  const camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.1, 120);
  camera.position.set(0, 3.7, 12);
  camera.lookAt(0, 1.85, 0);
  const character = await createCastMember(story.character);
  scene.add(character);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const inkPass = createInkPass(new THREE.Vector2(720, 1280), scene, camera);
  inkPass.selectedObjects = [...world.group.children, character];
  composer.addPass(inkPass);
  composer.addPass(createGradePass());
  const lensBlur = createLensBlurPass();
  composer.addPass(lensBlur);
  composer.addPass(new OutputPass());

  return {
    render(seconds) {
      const time = storyTime(story, seconds);
      const shot = activeShotAt(story, time);
      world.update(time);
      character.position.x = Math.sin(time * 0.62) * 0.07;
      character.position.y = -0.5 + Math.sin(time * 1.35) * 0.06;
      camera.position.x = Math.sin(time * 0.2) * 0.14;
      camera.lookAt(0, shot?.camera?.includes("close") ? 2.15 : 1.85, 0);
      composer.render();
    },
    resize(width, height) {
      const currentWidth = Math.max(1, Math.floor(width));
      const currentHeight = Math.max(1, Math.floor(height));
      renderer.setSize(currentWidth, currentHeight, false);
      camera.aspect = currentWidth / currentHeight;
      camera.updateProjectionMatrix();
      composer.setSize(currentWidth, currentHeight);
      inkPass.setSize(currentWidth, currentHeight);
      const resolution = lensBlur.uniforms.resolution?.value as THREE.Vector2 | undefined;
      resolution?.set(currentWidth, currentHeight);
    },
    dispose() {
      for (const pass of composer.passes) pass.dispose?.();
      composer.dispose();
      world.dispose();
      character.material.map?.dispose();
      character.material.dispose();
      renderer.dispose();
    },
  };
}
