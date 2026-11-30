/**
 * The 3D world behind the whole site.
 *
 * One fixed full-screen canvas. Seven stations sit along a path through space; scroll
 * position (turned into a continuous station index by SpaceCanvas) moves the camera
 * along smooth curves between them. Bloom makes the bright parts glow, the field of view
 * kicks wider and dust streaks when you scroll fast, the camera drifts with the cursor,
 * and a lens shift keeps each station beside its text instead of under it.
 */
import {
  AmbientLight,
  CatmullRomCurve3,
  HalfFloatType,
  HemisphereLight,
  NoToneMapping,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { JOURNEY } from "./journey";
import { createBackground } from "./background";
import {
  PALETTE,
  clamp,
  createFader,
  damp,
  easeOutCubic,
  glowTexture,
  lerp,
  smooth,
  type Station,
  type StationContext,
} from "./shared";
import { createCore } from "./stations/core";
import { createOrbits } from "./stations/orbits";
import { createDocsWorld } from "./stations/docsWorld";
import { createStockWorld } from "./stations/stockWorld";
import { createConstellation } from "./stations/constellation";
import { createGalaxy } from "./stations/galaxy";
import { createEarth, type EarthPlace } from "./stations/earth";
import type { MorphShape } from "./stations/shapes";
import type { FrameInfo } from "./bus";

export type WorldOptions = {
  experienceNames: string[];
  morphShapes: MorphShape[];
  places: { home: EarthPlace; links: EarthPlace[] };
  onFrame(info: FrameInfo): void;
};

export type World = {
  /** Where the camera should head: 0 = first stop … JOURNEY.length - 1 = last. */
  setTarget(s: number): void;
  /** Toolkit morph: 0 = first shape … shapes - 1 = last. */
  setMorph(progress: number): void;
  /** Which experience planet is in focus. */
  setFocus(index: number): void;
  /** Cursor position in -1..1 (y up); `active` is false when it leaves the window. */
  setPointer(x: number, y: number, active: boolean): void;
  /** Begin the intro flight (call when the loader starts to fade). */
  start(): void;
  dispose(): void;
};

const BASE_FOV = 50;
const ORIGIN = new Vector2();

export function createWorld(container: HTMLElement, options: WorldOptions): World | null {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = window.matchMedia("(max-width: 820px), (pointer: coarse)").matches;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "monospace";

  let renderer: WebGLRenderer;
  try {
    // Phones render directly (no bloom), so they need the canvas's own anti-aliasing
    renderer = new WebGLRenderer({ antialias: small, alpha: false, powerPreference: "high-performance", stencil: false });
  } catch {
    return null;
  }
  let pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(PALETTE.space, 1);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(BASE_FOV, 1, 0.1, 1500);
  scene.add(new AmbientLight(0x8090c0, 0.35), new HemisphereLight(0xbfd2ff, 0x1a1530, 0.6));

  /* ---------- Content ---------- */
  const glow = glowTexture();
  const background = createBackground({ small, reduceMotion, pixelRatio });
  scene.add(background.group);

  const context = (i: number): StationContext => ({
    center: new Vector3(...JOURNEY[i].center),
    camera,
    small,
    reduceMotion,
    pixelRatio,
    glow,
    font,
  });
  const core = createCore(context(0));
  const orbits = createOrbits(context(1), options.experienceNames);
  const docs = createDocsWorld(context(2));
  const stock = createStockWorld(context(3));
  const constellation = createConstellation(context(4), options.morphShapes);
  const galaxy = createGalaxy(context(5));
  const earth = createEarth(context(6), options.places);
  const stations: Station[] = [core, orbits, docs, stock, constellation, galaxy, earth];
  stations.forEach((s) => scene.add(s.group));
  const faders = stations.map((s) => createFader(s.group));

  /* ---------- Post-processing (bloom) on capable screens ---------- */
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (!small) {
    // 4x multisampled target so edges stay smooth through the bloom pass
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new Vector2(256, 256), 0.55, 0.45, 0.32);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  /* ---------- Camera path ---------- */
  const stops = JOURNEY.map((j) => ({
    position: new Vector3(...j.center).add(new Vector3(...j.offset)),
    target: new Vector3(...j.center),
  }));
  const positionCurve = new CatmullRomCurve3(stops.map((s) => s.position), false, "centripetal");
  const targetCurve = new CatmullRomCurve3(stops.map((s) => s.target), false, "centripetal");
  const last = JOURNEY.length - 1;

  let width = 1;
  let height = 1;
  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    composer?.setSize(width, height);
    bloom?.resolution.set(width / 2, height / 2);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    constellation.setAspect(camera.aspect);
  }
  resize();
  window.addEventListener("resize", resize);

  /* ---------- State ---------- */
  let target = 0;
  let s = 0;
  let focus = 0;
  const pointer = new Vector2();
  const pointerSmooth = new Vector2();
  let pointerActive = false;
  let started = reduceMotion;
  let intro = reduceMotion ? 1 : 0;
  const introOffset = new Vector3(0, 7, 70);

  const position = new Vector3();
  const look = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const previous = new Vector3();
  const velocity = new Vector3();
  let first = true;

  function applyLens(sNow: number) {
    const i = Math.floor(clamp(sNow, 0, last));
    const j = Math.min(i + 1, last);
    const shift = lerp(JOURNEY[i].shift, JOURNEY[j].shift, smooth(clamp(sNow - i, 0, 1)));
    if (camera.aspect < 0.9 || width <= 640) {
      // Portrait: put the object in the upper part of the screen, text below it
      camera.setViewOffset(width, height, 0, height * 0.17, width, height);
    } else {
      camera.setViewOffset(width, height, -shift * width, 0, width, height);
    }
  }

  /* ---------- Loop ---------- */
  let raf = 0;
  let lastTime = performance.now();
  let time = 0;
  let frameCount = 0;
  let slowFrames = 0;
  let quality = 2; // 2 = full, 1 = lower resolution, 0 = no bloom

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    if (document.hidden) return;
    const dt = Math.min(rawDt, 0.05);
    time += dt;

    // Ease toward the scroll target; reduced motion jumps between stops
    const before = s;
    s = reduceMotion ? Math.round(target) : damp(s, target, 2.6, dt);
    const speed = Math.abs(s - before) / Math.max(dt, 1e-4);

    positionCurve.getPoint(clamp(s, 0, last) / last, position);
    targetCurve.getPoint(clamp(s, 0, last) / last, look);
    // Narrow portrait screens: step back so objects fit the width
    if (camera.aspect < 0.9) position.sub(look).multiplyScalar(1.3).add(look);

    if (started && intro < 1) intro = Math.min(1, intro + dt / 2.8);
    if (intro < 1) position.addScaledVector(introOffset, 1 - easeOutCubic(intro));

    // Drift with the cursor
    if (!reduceMotion) pointerSmooth.lerp(pointerActive ? pointer : ORIGIN, 1 - Math.exp(-dt * 2.5));
    camera.position.copy(position);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, pointerSmooth.x * 0.7).addScaledVector(up, pointerSmooth.y * 0.4);
    camera.lookAt(look);

    if (first) {
      previous.copy(camera.position);
      first = false;
    }
    velocity.copy(camera.position).sub(previous).divideScalar(Math.max(dt, 1e-4));
    previous.copy(camera.position);

    camera.fov = BASE_FOV + (reduceMotion ? 0 : Math.min(speed, 2) * 5);
    applyLens(s); // also refreshes the projection matrix

    // Each station is fully visible within a quarter stop and gone beyond ~0.65 of one,
    // so the next world only appears once you're well on your way: it never sits glowing
    // behind the one you're reading about. Mid-flight the two cross-fade.
    stations.forEach((station, i) => {
      const near = clamp(1 - Math.abs(s - i), 0, 1);
      const fade = smooth(clamp((near - 0.35) / 0.4, 0, 1));
      station.group.visible = fade > 0.002;
      if (!station.group.visible) return;
      station.update(time, dt, near, fade);
      faders[i](fade);
    });
    orbits.setFocus(focus);
    constellation.setPointer(pointer.x, pointer.y, pointerActive);
    background.update(time, dt, camera, velocity, speed);

    if (composer && quality > 0) composer.render(dt);
    else renderer.render(scene, camera);

    frameCount++;
    if (frameCount % 3 === 0) {
      options.onFrame({ s, speed, x: camera.position.x, y: camera.position.y, z: camera.position.z });
    }

    // Step quality down if frames stay slow
    if (rawDt > 1 / 38) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 90 && quality > 0) {
      quality--;
      slowFrames = 0;
      if (quality === 1) {
        pixelRatio = 1;
        renderer.setPixelRatio(1);
        composer?.setPixelRatio(1);
        resize();
      }
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    setTarget(value) {
      target = clamp(value, 0, last);
    },
    setMorph(progress) {
      constellation.setProgress(progress);
    },
    setFocus(index) {
      focus = index;
    },
    setPointer(x, y, active) {
      pointer.set(x, y);
      pointerActive = active;
    },
    start() {
      started = true;
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      stations.forEach((st) => st.dispose());
      background.dispose();
      glow.dispose();
      composer?.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
