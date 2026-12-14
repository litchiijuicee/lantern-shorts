import * as THREE from "three";

import { createCardShade } from "./cardshade";
import { createPaintTexture } from "./paint";
import { createSoftShade } from "./shade";
import { createToonGradient } from "./toon";
import type { WorldPreset } from "./story";

export interface BuiltWorld {
  group: THREE.Group;
  update(seconds: number): void;
  dispose(): void;
}

const palette: Record<WorldPreset, { sky: number; ground: number; hill: number; far: number; glow: number }> = {
  "dawn-meadow": { sky: 0x9bc4d2, ground: 0x94b19a, hill: 0x668d83, far: 0x829eaa, glow: 0xffd69a },
  "moonlit-coast": { sky: 0x4c6886, ground: 0x697f89, hill: 0x344c64, far: 0x536d85, glow: 0xe7d6a5 },
  "cloud-garden": { sky: 0xb7bdd5, ground: 0xb0a9be, hill: 0x857f9d, far: 0xa39cb5, glow: 0xffe6bc },
};

function addHill(
  parent: THREE.Group,
  material: THREE.Material,
  position: THREE.Vector3,
  scale: THREE.Vector3,
): THREE.Mesh {
  const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), material);
  hill.position.copy(position);
  hill.scale.copy(scale);
  hill.receiveShadow = true;
  parent.add(hill);
  return hill;
}

export function createWorld(preset: WorldPreset): BuiltWorld {
  const colors = palette[preset];
  const group = new THREE.Group();
  const gradient = createToonGradient();
  const paint = createPaintTexture(preset.length * 17);
  const groundMaterial = createCardShade(colors.ground, gradient, paint);
  const hillMaterial = createCardShade(colors.hill, gradient);
  const farMaterial = createCardShade(colors.far, gradient);
  const trimMaterial = createSoftShade(colors.glow, { roughness: 0.8 });

  const groundGeometry = new THREE.PlaneGeometry(90, 90, 36, 36);
  const positions = groundGeometry.attributes.position;
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    positions.setZ(index, -0.16 * Math.sin(x * 0.07) * Math.cos(y * 0.06));
  }
  groundGeometry.computeVertexNormals();
  groundGeometry.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.position.y = -0.55;
  ground.receiveShadow = true;
  group.add(ground);

  addHill(group, farMaterial, new THREE.Vector3(-8, -0.8, -8), new THREE.Vector3(7, 2.6, 3.2));
  addHill(group, farMaterial, new THREE.Vector3(8, -0.9, -9), new THREE.Vector3(8, 3.2, 3.7));
  addHill(group, hillMaterial, new THREE.Vector3(-4, -0.9, -5), new THREE.Vector3(4.4, 2, 2.6));
  addHill(group, hillMaterial, new THREE.Vector3(5, -0.95, -5.2), new THREE.Vector3(5, 2.5, 2.4));

  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.09, 10, 40), trimMaterial);
  arch.rotation.x = Math.PI / 2;
  arch.position.set(2.2, 1.05, -3.2);
  arch.castShadow = true;
  group.add(arch);

  const lightMaterial = new THREE.MeshBasicMaterial({ color: colors.glow });
  const lightPoints: Array<{ mesh: THREE.Mesh; baseY: number }> = [];
  for (let index = 0; index < 20; index += 1) {
    const mote = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), lightMaterial);
    mote.position.set(
      Math.sin(index * 27.1) * 5.5,
      0.3 + ((index * 0.71) % 3.3),
      -4 + Math.cos(index * 13.7) * 3.4,
    );
    group.add(mote);
    lightPoints.push({ mesh: mote, baseY: mote.position.y });
  }

  const moth = new THREE.Group();
  const mothBody = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), createSoftShade(0x485261));
  moth.add(mothBody);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), createSoftShade(colors.glow, { opacity: 0.86, transparent: true }));
    wing.position.x = side * 0.1;
    wing.scale.set(1, 0.6, 0.2);
    moth.add(wing);
  }
  moth.position.set(2.8, 2.5, 0.2);
  group.add(moth);

  return {
    group,
    update(seconds) {
      for (const [index, point] of lightPoints.entries()) {
        point.mesh.position.y = point.baseY + Math.sin(seconds * 1.3 + index * 0.64) * 0.16;
      }
      moth.position.x = 2.8 + Math.sin(seconds * 0.7) * 0.22;
      moth.position.y = 2.5 + Math.sin(seconds * 1.1) * 0.13;
      moth.rotation.z = Math.sin(seconds * 2.6) * 0.09;
    },
    dispose() {
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material.dispose();
      });
      paint.dispose();
      gradient.dispose();
    },
  };
}
