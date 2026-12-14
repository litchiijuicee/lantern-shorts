import * as THREE from "three";

import type { WorldPreset } from "./story";

const lightColors: Record<WorldPreset, { sky: number; ground: number; key: number }> = {
  "dawn-meadow": { sky: 0xfff0d7, ground: 0x586776, key: 0xffdca9 },
  "moonlit-coast": { sky: 0xd4e3ff, ground: 0x35465d, key: 0xc5ddff },
  "cloud-garden": { sky: 0xfff2e8, ground: 0x635b78, key: 0xffdfc4 },
};

export function installLights(scene: THREE.Scene, preset: WorldPreset): void {
  const colors = lightColors[preset];
  scene.add(new THREE.HemisphereLight(colors.sky, colors.ground, 1.7));

  const key = new THREE.DirectionalLight(colors.key, 2.6);
  key.position.set(-4, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xd7e9ef, 0.72);
  fill.position.set(5, 4, -3);
  scene.add(fill);
}
