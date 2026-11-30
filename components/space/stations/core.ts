/**
 * Station 1, the hero: a black hole.
 * A tilted accretion disk of particles orbits it (inner particles faster, the side
 * moving toward the camera brighter), a camera-facing ring stands in for the lensed far
 * side of the disk, and a thin photon ring hugs the black event horizon.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from "three";
import { GLSL_SOFT_POINT, PALETTE, disposeTree, dynamic, gaussFromRand, type Station, type StationContext } from "./common";
import { seeded } from "./shapes";

const HORIZON = 1.02;
const R_IN = 1.35;
const R_OUT = 5.2;

const diskVertex = /* glsl */ `
  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute float aRand;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSpin;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uCool;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float k = clamp((aRadius - ${R_IN.toFixed(2)}) / ${(R_OUT - R_IN).toFixed(2)}, 0.0, 1.0);
    // Keplerian: angular speed falls off with radius^1.5
    float a = aAngle + uTime * uSpin * 2.6 / pow(aRadius, 1.5);
    vec3 p = vec3(cos(a) * aRadius, aHeight, sin(a) * aRadius);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = (1.0 + (1.0 - k) * 1.8) * (0.55 + aRand * 0.9) * uPixelRatio * 12.0 / -view.z;

    // Relativistic beaming, roughly: brighter where the gas moves toward the camera
    vec3 velocity = normalize(normalMatrix * vec3(-sin(a), 0.0, cos(a)));
    float beam = 1.0 + 0.7 * -velocity.z;

    vec3 c = mix(uHot, uMid, smoothstep(0.0, 0.3, k));
    c = mix(c, uCool, smoothstep(0.3, 1.0, k));
    vColor = c * (1.5 - k * 0.7) * beam;
    vAlpha = 1.0 - k * 0.5;
  }
`;

const ringVertex = /* glsl */ `
  attribute float aRadius;
  attribute float aAngle;
  attribute float aRand;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSpin;
  uniform vec3 uHot;
  uniform vec3 uMid;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float a = aAngle + uTime * uSpin * 0.35;
    vec3 p = vec3(cos(a) * aRadius, sin(a) * aRadius * 0.92, 0.0);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float k = clamp((aRadius - ${(HORIZON + 0.1).toFixed(2)}) / 1.3, 0.0, 1.0);
    gl_PointSize = (1.0 + (1.0 - k) * 1.5) * (0.6 + aRand * 0.8) * uPixelRatio * 10.0 / -view.z;
    vColor = mix(uHot, uMid, k) * (1.6 - k);
    vAlpha = (1.0 - k) * 0.9;
  }
`;

const pointFragment = /* glsl */ `
  ${GLSL_SOFT_POINT}
  uniform float uFade;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(vColor, softPoint() * vAlpha * uFade);
    #include <colorspace_fragment>
  }
`;

export function createCore(ctx: StationContext): Station {
  const group = new Group();
  group.position.copy(ctx.center);
  const rand = seeded(77);
  const spin = ctx.reduceMotion ? 0 : 1;

  /* Accretion disk, tilted toward the camera */
  const tilt = new Group();
  tilt.rotation.set(0.38, 0, -0.16);
  group.add(tilt);

  const count = ctx.small ? 14000 : 34000;
  const radius = new Float32Array(count);
  const angle = new Float32Array(count);
  const height = new Float32Array(count);
  const rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = R_IN + (R_OUT - R_IN) * Math.pow(rand(), 1.7);
    radius[i] = r;
    angle[i] = rand() * Math.PI * 2;
    height[i] = gaussFromRand(rand) * (0.025 + 0.11 * ((r - R_IN) / (R_OUT - R_IN)));
    rnd[i] = rand();
  }
  const diskGeometry = new BufferGeometry();
  diskGeometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
  diskGeometry.setAttribute("aRadius", new BufferAttribute(radius, 1));
  diskGeometry.setAttribute("aAngle", new BufferAttribute(angle, 1));
  diskGeometry.setAttribute("aHeight", new BufferAttribute(height, 1));
  diskGeometry.setAttribute("aRand", new BufferAttribute(rnd, 1));
  const diskMat = new ShaderMaterial({
    vertexShader: diskVertex,
    fragmentShader: pointFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: ctx.pixelRatio },
      uSpin: { value: spin },
      // White-hot inner edge, amber through the middle, violet-blue at the rim
      uHot: { value: new Color("#fff2d8") },
      uMid: { value: new Color("#ffa94d") },
      uCool: { value: PALETTE.accent2.clone().lerp(PALETTE.accent, 0.4) },
      uFade: { value: 1 },
    },
  });
  const disk = new Points(diskGeometry, diskMat);
  disk.frustumCulled = false;
  tilt.add(disk);

  /* Lensed far side: a ring that always faces the camera */
  const billboard = new Group();
  group.add(billboard);
  const ringCount = ctx.small ? 4000 : 9000;
  const ringRadius = new Float32Array(ringCount);
  const ringAngle = new Float32Array(ringCount);
  const ringRand = new Float32Array(ringCount);
  for (let i = 0; i < ringCount; i++) {
    ringRadius[i] = HORIZON + 0.1 + Math.pow(rand(), 3) * 1.4;
    ringAngle[i] = rand() * Math.PI * 2;
    ringRand[i] = rand();
  }
  const ringGeometry = new BufferGeometry();
  ringGeometry.setAttribute("position", new BufferAttribute(new Float32Array(ringCount * 3), 3));
  ringGeometry.setAttribute("aRadius", new BufferAttribute(ringRadius, 1));
  ringGeometry.setAttribute("aAngle", new BufferAttribute(ringAngle, 1));
  ringGeometry.setAttribute("aRand", new BufferAttribute(ringRand, 1));
  const ringMat = new ShaderMaterial({
    vertexShader: ringVertex,
    fragmentShader: pointFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: ctx.pixelRatio },
      uSpin: { value: spin },
      uHot: { value: new Color("#fff2d8") },
      uMid: { value: new Color("#ffa94d").lerp(PALETTE.accent2, 0.4) },
      uFade: { value: 1 },
    },
  });
  const lensed = new Points(ringGeometry, ringMat);
  lensed.frustumCulled = false;
  lensed.position.z = -0.4;
  billboard.add(lensed);

  /* Photon ring + event horizon */
  const photon = new Mesh(
    new RingGeometry(HORIZON + 0.02, HORIZON + 0.08, 160),
    new MeshBasicMaterial({ color: PALETTE.hot.clone().multiplyScalar(2.2), transparent: true, blending: AdditiveBlending, depthWrite: false }),
  );
  billboard.add(photon);
  const horizon = new Mesh(new SphereGeometry(HORIZON, 64, 48), new MeshBasicMaterial({ color: 0x000000 }));
  group.add(horizon);

  /* Soft glow around everything */
  const halo = new Sprite(
    dynamic(new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent2, transparent: true, opacity: 0.26, depthWrite: false, blending: AdditiveBlending })),
  );
  halo.scale.setScalar(19);
  halo.position.z = -1;
  group.add(halo);
  const warmth = new Sprite(
    new SpriteMaterial({ map: ctx.glow, color: PALETTE.warm, transparent: true, opacity: 0.28, depthWrite: false, blending: AdditiveBlending }),
  );
  warmth.scale.setScalar(7);
  warmth.position.z = -0.6;
  group.add(warmth);

  return {
    group,
    update(time, dt, near, fade) {
      diskMat.uniforms.uTime.value = time;
      ringMat.uniforms.uTime.value = time;
      billboard.quaternion.copy(ctx.camera.quaternion);
      // Breathe a little when the camera is close
      if (!ctx.reduceMotion) tilt.rotation.y = Math.sin(time * 0.15) * 0.08;
      halo.material.opacity = (0.14 + 0.12 * near) * fade;
      void dt;
    },
    dispose() {
      disposeTree(group);
    },
  };
}
