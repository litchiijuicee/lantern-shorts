import * as THREE from "three";

export interface CastMemberOptions {
  image?: string;
  height?: number;
}

function makeTravelerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 576;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable for the traveler sprite.");
  context.clearRect(0, 0, canvas.width, canvas.height);

  const halo = context.createRadialGradient(192, 230, 20, 192, 230, 170);
  halo.addColorStop(0, "rgba(255, 233, 190, 0.34)");
  halo.addColorStop(1, "rgba(255, 233, 190, 0)");
  context.fillStyle = halo;
  context.fillRect(0, 25, 384, 440);

  context.fillStyle = "#2c3b4e";
  context.beginPath();
  context.moveTo(143, 257);
  context.quadraticCurveTo(95, 308, 83, 518);
  context.quadraticCurveTo(192, 556, 301, 516);
  context.quadraticCurveTo(284, 308, 241, 257);
  context.closePath();
  context.fill();
  context.fillStyle = "#71869a";
  context.beginPath();
  context.moveTo(162, 282);
  context.quadraticCurveTo(135, 360, 137, 516);
  context.quadraticCurveTo(195, 534, 251, 515);
  context.quadraticCurveTo(245, 359, 222, 282);
  context.closePath();
  context.fill();

  context.fillStyle = "#ead9c5";
  context.beginPath();
  context.ellipse(192, 184, 61, 75, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#465a70";
  context.beginPath();
  context.moveTo(130, 195);
  context.quadraticCurveTo(123, 80, 192, 75);
  context.quadraticCurveTo(264, 82, 254, 197);
  context.quadraticCurveTo(229, 155, 204, 139);
  context.quadraticCurveTo(176, 174, 130, 195);
  context.closePath();
  context.fill();
  context.fillStyle = "#27374a";
  context.beginPath();
  context.ellipse(169, 191, 6, 3, 0, 0, Math.PI * 2);
  context.ellipse(215, 191, 6, 3, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#d8ae76";
  context.beginPath();
  context.arc(192, 227, 7, 0, Math.PI * 2);
  context.fill();
  return new THREE.CanvasTexture(canvas);
}

export async function createCastMember(options: CastMemberOptions = {}): Promise<THREE.Sprite> {
  const texture = options.image
    ? await new THREE.TextureLoader().loadAsync(options.image)
    : makeTravelerTexture();
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: false,
    }),
  );
  sprite.center.set(0.5, 0);
  sprite.position.set(0, -0.5, 0.6);
  const height = options.height ?? 3;
  const image = texture.image as { width?: number; height?: number };
  const aspect = image.width && image.height ? image.width / image.height : 2 / 3;
  sprite.scale.set(height * aspect, height, 1);
  sprite.renderOrder = 2;
  return sprite;
}
