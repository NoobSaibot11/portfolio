/** Everything the station modules share, in one import. */
import {
  AdditiveBlending,
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from "three";

export * from "../shared";
export { gauss as gaussFromRand, seeded } from "./shapes";

/** Common vertex shader for lit spheres: passes position, view-space normal and view direction. */
export const SPHERE_VERTEX = /* glsl */ `
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vPos = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const atmosphereVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vToCamera;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vToCamera = normalize(-view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const atmosphereFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  uniform float uFade;
  varying vec3 vNormal;
  varying vec3 vToCamera;
  void main() {
    float edge = clamp(-dot(normalize(vNormal), normalize(vToCamera)) * 1.7, 0.0, 1.0);
    gl_FragColor = vec4(uColor, pow(edge, 3.0) * uStrength * uFade);
    #include <colorspace_fragment>
  }
`;

/** A glowing shell around a planet: brightest at the planet's edge, fading outward. */
export function makeAtmosphere(radius: number, color: Color, strength: number) {
  return new Mesh(
    new SphereGeometry(radius, 64, 48),
    new ShaderMaterial({
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uColor: { value: color.clone() }, uStrength: { value: strength }, uFade: { value: 1 } },
    }),
  );
}
