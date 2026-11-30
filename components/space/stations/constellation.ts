/**
 * Station 5, Toolkit: a constellation of ~12,000 stars that morphs into a shape for each
 * skill group (server rack, database, neural sphere, </>, infinity loop) as the
 * Toolkit steps scroll past. The blend runs in the vertex shader with a per-star delay,
 * so shapes dissolve and re-form. Stars swing out of the cursor's way, and assemble
 * from a scattered cloud the first time the camera arrives.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Points,
  ShaderMaterial,
  Vector2,
} from "three";
import { PALETTE, disposeTree, seeded, type Station, type StationContext } from "./common";
import { makeShape, shuffle, type MorphShape } from "./shapes";

const vertexShader = /* glsl */ `
  uniform float uMix;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotion;
  uniform float uIntro;
  uniform float uAspect;
  uniform vec2 uMouse;
  uniform float uMouseStrength;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  attribute vec3 aTo;
  attribute vec3 aScatter;
  attribute float aRand;
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = clamp((uMix - aRand * 0.4) / 0.6, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(position, aTo, t);
    float flight = sin(t * 3.14159265);
    p += normalize(p + vec3(0.0001, 0.0002, 0.0003)) * flight * (0.3 + aRand * 0.5);
    p += uMotion * 0.02 * vec3(sin(uTime * 1.1 + aRand * 31.0), cos(uTime * 0.9 + aRand * 17.0), sin(uTime * 1.3 + aRand * 11.0));

    float intro = clamp((uIntro - aRand * 0.35) / 0.65, 0.0, 1.0);
    intro = 1.0 - pow(1.0 - intro, 3.0);
    p = mix(aScatter, p, intro);

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * view;
    vec2 ndc = clip.xy / clip.w;
    vec2 diff = (ndc - uMouse) * vec2(uAspect, 1.0);
    float force = uMouseStrength * smoothstep(0.32, 0.0, length(diff));
    ndc += normalize(diff + 1e-5) / vec2(uAspect, 1.0) * force * 0.14;
    clip.xy = ndc * clip.w;
    gl_Position = clip;
    gl_PointSize = (0.55 + aSize) * (1.0 + force) * uPixelRatio * 36.0 / -view.z;

    float k = clamp(p.x * 0.2 + p.y * 0.14 + 0.5, 0.0, 1.0);
    vColor = mix(uColorA, uColorB, k);
    vColor = mix(vColor, uColorC, step(0.86, aRand));
    vColor *= 1.0 + force * 1.5;
    vAlpha = (0.55 + 0.45 * (1.0 - flight)) * intro;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uFade;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, pow(smoothstep(0.5, 0.0, d), 1.5) * vAlpha * 0.75 * uFade);
    #include <colorspace_fragment>
  }
`;

export type ConstellationStation = Station & {
  setProgress(progress: number): void;
  setPointer(x: number, y: number, active: boolean): void;
  setAspect(aspect: number): void;
};

export function createConstellation(ctx: StationContext, shapeNames: MorphShape[]): ConstellationStation {
  const group = new Group();
  group.position.copy(ctx.center);
  group.scale.setScalar(1.45);
  const count = ctx.small ? 7000 : 12000;
  const names = shapeNames.length > 0 ? shapeNames : (["neural"] as MorphShape[]);
  const shapes = names.map((n, i) => shuffle(makeShape(n, count, 11 + i * 97, ctx.font), seeded(5 + i)));

  const from = new Float32Array(shapes[0]);
  const to = new Float32Array(shapes[Math.min(1, shapes.length - 1)]);
  const scatter = new Float32Array(count * 3);
  const rands = new Float32Array(count);
  const sizes = new Float32Array(count);
  const rand = seeded(3);
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 7 + rand() * 9;
    scatter.set([Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r, Math.sin(phi) * Math.sin(theta) * r], i * 3);
    rands[i] = rand();
    sizes[i] = Math.pow(rand(), 3) * 1.4;
  }
  const geometry = new BufferGeometry();
  const fromAttr = new BufferAttribute(from, 3);
  const toAttr = new BufferAttribute(to, 3);
  geometry.setAttribute("position", fromAttr);
  geometry.setAttribute("aTo", toAttr);
  geometry.setAttribute("aScatter", new BufferAttribute(scatter, 3));
  geometry.setAttribute("aRand", new BufferAttribute(rands, 1));
  geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));

  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uMix: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: ctx.pixelRatio },
      uMotion: { value: ctx.reduceMotion ? 0 : 1 },
      uIntro: { value: ctx.reduceMotion ? 1 : 0 },
      uAspect: { value: 1 },
      uMouse: { value: new Vector2(10, 10) },
      uMouseStrength: { value: 0 },
      uColorA: { value: PALETTE.accent.clone() },
      uColorB: { value: PALETTE.accent2.clone() },
      uColorC: { value: PALETTE.accent3.clone() },
      uFade: { value: 1 },
    },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);

  let shownFrom = 0;
  let shownTo = Math.min(1, shapes.length - 1);
  let targetMix = 0;
  let mix = 0;
  let introStarted = ctx.reduceMotion;
  let sway = 0;
  let mouseActive = false;
  let strength = 0;
  const mouse = new Vector2(10, 10);

  return {
    group,
    setProgress(progress) {
      const last = shapes.length - 1;
      const p = Math.min(Math.max(progress, 0), last);
      const i = Math.min(Math.floor(p), Math.max(last - 1, 0));
      const j = Math.min(i + 1, last);
      if (i !== shownFrom || j !== shownTo) {
        from.set(shapes[i]);
        to.set(shapes[j]);
        fromAttr.needsUpdate = true;
        toAttr.needsUpdate = true;
        shownFrom = i;
        shownTo = j;
      }
      const local = p - i;
      targetMix = ctx.reduceMotion ? (local < 0.5 ? 0 : 1) : Math.min(Math.max((local - 0.22) / 0.56, 0), 1);
    },
    setPointer(x, y, active) {
      mouse.set(x, y);
      mouseActive = active && !ctx.reduceMotion;
    },
    setAspect(aspect) {
      material.uniforms.uAspect.value = aspect;
    },
    update(time, dt, near) {
      const u = material.uniforms;
      if (!introStarted && near > 0.55) introStarted = true;
      if (introStarted && u.uIntro.value < 1) u.uIntro.value = Math.min(1, u.uIntro.value + dt / 2);
      mix = ctx.reduceMotion ? targetMix : mix + (targetMix - mix) * (1 - Math.exp(-dt * 6));
      u.uMix.value = mix;
      u.uTime.value = time;
      strength += ((mouseActive && near > 0.6 ? 1 : 0) - strength) * (1 - Math.exp(-dt * 5));
      u.uMouseStrength.value = strength;
      u.uMouse.value.lerp(mouse, 1 - Math.exp(-dt * 12));
      if (!ctx.reduceMotion) {
        sway += dt;
        points.rotation.set(Math.sin(sway * 0.27) * 0.12, Math.sin(sway * 0.35) * 0.45, 0);
      }
    },
    dispose() {
      disposeTree(group);
    },
  };
}
