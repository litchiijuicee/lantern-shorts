import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const softLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1, 1) },
    blurStrength: { value: 0.0007 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float blurStrength;
    varying vec2 vUv;
    void main() {
      vec2 stepSize = (1.0 / max(resolution, vec2(1.0))) * blurStrength * 1000.0;
      vec4 color = texture2D(tDiffuse, vUv) * 0.4;
      color += texture2D(tDiffuse, vUv + vec2(stepSize.x, 0.0)) * 0.15;
      color += texture2D(tDiffuse, vUv - vec2(stepSize.x, 0.0)) * 0.15;
      color += texture2D(tDiffuse, vUv + vec2(0.0, stepSize.y)) * 0.15;
      color += texture2D(tDiffuse, vUv - vec2(0.0, stepSize.y)) * 0.15;
      gl_FragColor = color;
    }
  `,
};

export function createLensBlurPass(): ShaderPass {
  return new ShaderPass(softLensShader);
}
