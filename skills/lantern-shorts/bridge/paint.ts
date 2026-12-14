import * as THREE from "three";

export function createPaintTexture(seed = 41): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable for procedural paint.");

  let state = seed >>> 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  context.fillStyle = "#d7d1bd";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < 1300; index += 1) {
    const alpha = 0.018 + random() * 0.07;
    context.fillStyle = `rgba(51, 57, 57, ${alpha})`;
    context.fillRect(random() * 256, random() * 256, 1 + random() * 2.5, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = 4;
  return texture;
}
