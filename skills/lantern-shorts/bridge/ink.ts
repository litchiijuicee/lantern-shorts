import * as THREE from "three";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";

export function createInkPass(
  resolution: THREE.Vector2,
  scene: THREE.Scene,
  camera: THREE.Camera,
): OutlinePass {
  const pass = new OutlinePass(resolution, scene, camera);
  pass.edgeStrength = 1.15;
  pass.edgeGlow = 0.04;
  pass.edgeThickness = 1.1;
  pass.pulsePeriod = 0;
  pass.visibleEdgeColor.set("#354254");
  pass.hiddenEdgeColor.set("#647183");
  return pass;
}
