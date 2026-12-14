import * as THREE from "three";

import { createToonMaterial } from "./toon";

export function createCardShade(
  color: THREE.ColorRepresentation,
  gradientMap: THREE.Texture,
  texture?: THREE.Texture,
): THREE.MeshToonMaterial {
  const material = createToonMaterial(color, gradientMap);
  if (texture) {
    material.map = texture;
    material.needsUpdate = true;
  }
  material.side = THREE.DoubleSide;
  return material;
}
