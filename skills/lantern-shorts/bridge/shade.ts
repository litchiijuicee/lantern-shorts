import * as THREE from "three";

export interface SoftShadeOptions {
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
}

export function createSoftShade(
  color: THREE.ColorRepresentation,
  options: SoftShadeOptions = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.94,
    metalness: options.metalness ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });
}
