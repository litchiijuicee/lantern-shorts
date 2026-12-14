import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const colorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 0.88 },
    contrast: { value: 1.04 },
    warmth: { value: 0.025 },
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
    uniform float saturation;
    uniform float contrast;
    uniform float warmth;
    varying vec2 vUv;
    void main() {
      vec4 source = texture2D(tDiffuse, vUv);
      vec3 color = (source.rgb - 0.5) * contrast + 0.5;
      float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(luminance), color, saturation);
      color.r += warmth;
      color.b -= warmth * 0.55;
      gl_FragColor = vec4(color, source.a);
    }
  `,
};

export function createGradePass(): ShaderPass {
  return new ShaderPass(colorGradeShader);
}
