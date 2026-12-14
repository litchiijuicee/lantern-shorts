import * as THREE from "three";

export function createToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([74, 120, 174, 226]);
  const gradient = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  gradient.magFilter = THREE.NearestFilter;
  gradient.minFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

export function createToonMaterial(
  color: THREE.ColorRepresentation,
  gradientMap: THREE.Texture,
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap,
  });
}
