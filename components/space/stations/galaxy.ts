/**
 * Station 6, About: a spiral galaxy seen from above. Stars are laid out along curved
 * arms and turn faster near the centre, which glows warm and fades to blue at the edge.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Points,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
} from "three";
import { PALETTE, disposeTree, seeded, type Station, type StationContext } from "./common";

const RADIUS = 13;

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  void main() {
    vec3 p = position;
    float dist = length(p.xz);
    // Inner stars go round faster
    float angle = atan(p.x, p.z) + uTime * 0.6 / (dist * 0.35 + 0.8);
    p.x = sin(angle) * dist;
    p.z = cos(angle) * dist;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = aSize * uPixelRatio * 34.0 / -view.z;
    vColor = aColor;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uFade;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, pow(smoothstep(0.5, 0.0, d), 2.0) * 0.8 * uFade);
    #include <colorspace_fragment>
  }
`;

export function createGalaxy(ctx: StationContext): Station {
  const group = new Group();
  group.position.copy(ctx.center);
  group.rotation.set(0.12, 0, 0.08);
  const rand = seeded(9000);

  const count = ctx.small ? 14000 : 32000;
  const branches = 4;
  const spin = 1.15;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const inside = PALETTE.hot.clone().lerp(PALETTE.warm, 0.35);
  const outside = PALETTE.accent.clone().lerp(PALETTE.accent2, 0.4);
  const tmp = new Color();
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rand(), 1.3) * RADIUS;
    const branch = ((i % branches) / branches) * Math.PI * 2;
    // Arms wind further out from the centre; stars stay fairly close to their arm
    const twist = r * spin * 0.42;
    const scatter = (power: number) => Math.pow(rand(), power) * (rand() < 0.5 ? 1 : -1) * 0.24 * (r * 0.16 + 0.45);
    positions[i * 3] = Math.cos(branch + twist) * r + scatter(3);
    positions[i * 3 + 1] = scatter(4) * 0.35;
    positions[i * 3 + 2] = Math.sin(branch + twist) * r + scatter(3);
    tmp.copy(inside).lerp(outside, Math.min(1, r / RADIUS * 1.15));
    if (rand() < 0.08) tmp.copy(PALETTE.accent3);
    const bright = 0.7 + rand() * 0.6;
    colors.set([tmp.r * bright, tmp.g * bright, tmp.b * bright], i * 3);
    sizes[i] = 0.4 + Math.pow(rand(), 3) * 1.6;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: ctx.pixelRatio }, uFade: { value: 1 } },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);

  const core = new Sprite(
    new SpriteMaterial({ map: ctx.glow, color: PALETTE.warm, transparent: true, opacity: 0.32, depthWrite: false, blending: AdditiveBlending }),
  );
  core.scale.setScalar(6);
  group.add(core);
  const haze = new Sprite(
    new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent2, transparent: true, opacity: 0.09, depthWrite: false, blending: AdditiveBlending }),
  );
  haze.scale.setScalar(30);
  group.add(haze);

  return {
    group,
    update(time) {
      if (!ctx.reduceMotion) material.uniforms.uTime.value = time;
    },
    dispose() {
      disposeTree(group);
    },
  };
}
