/**
 * The interactive 3D "exploded stack" shown in the hero.
 *
 * Plain three.js with no React, so StackCanvas can load it lazily after the page has rendered.
 * Layers float apart, request/response packets travel through them, and an AI node feeds the
 * API layer. It follows the mouse, can be dragged to rotate, lifts the layer under the cursor,
 * spreads out as the page scrolls, and re-colors itself when the site theme changes.
 */
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  QuadraticBezierCurve3,
  Raycaster,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type StackSceneLayer = { name: string; tech: string };

export type StackSceneOptions = {
  layers: StackSceneLayer[];
  ai: StackSceneLayer;
  /** CSS-module class names for the HTML labels drawn over the canvas. */
  classNames: {
    labels: string;
    label: string;
    index: string;
    name: string;
    tech: string;
    visible: string;
    active: string;
    ai: string;
  };
};

/* ---------- Sizes and tuning ---------- */

const SLAB = { w: 2.6, h: 0.22, d: 2.6, r: 0.1 };
const REST_SPREAD = 1.0; // distance between layer centers when nothing is happening
const ORB_OFFSET = new Vector3(-1.3, 1.08, 1.3); // AI node, relative to the top layer's center
const FOV = 30;
/** Where the packet "pipes" run through each slab (x, z). */
const PIPES: ReadonlyArray<readonly [number, number]> = [
  [0.62, 0.62],
  [-0.62, 0.62],
  [0.62, -0.62],
  [-0.62, -0.62],
  [0, 0],
];
const PACKETS = 8;
/** Camera looks from the +X +Z corner, slightly above: an isometric-style view. */
const VIEW_DIR = new Vector3(1, 0.82, 1).normalize();
/** Screen-right in world space for that view; used to push the stack left of the labels. */
const SCREEN_RIGHT = new Vector3(1, 0, -1).normalize();
/** The slab corner that sits furthest right on screen; layer labels hang off it. */
const LABEL_ANCHOR = new Vector3(SLAB.w / 2 - 0.04, 0, -(SLAB.d / 2 - 0.04));
const MAX_TURN = 0.7; // radians; keeps LABEL_ANCHOR the right-most corner

/* ---------- Small helpers ---------- */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent smoothing toward a target. */
const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t: number) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

function rgba(c: Color, a: number) {
  const hex = c.getHex();
  return `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${a})`;
}

/** Points around a rounded rectangle in the XZ plane, at height y. */
function roundedRectPoints(hx: number, hz: number, r: number, y: number, segments = 6) {
  const corners: Array<[number, number, number]> = [
    [hx - r, hz - r, 0],
    [-(hx - r), hz - r, Math.PI / 2],
    [-(hx - r), -(hz - r), Math.PI],
    [hx - r, -(hz - r), Math.PI * 1.5],
  ];
  const points: Vector3[] = [];
  for (const [cx, cz, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = start + (i / segments) * (Math.PI / 2);
      points.push(new Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
    }
  }
  return points;
}

function radialTexture(size: number, stops: Array<[number, string]>) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/* ---------- Theme ---------- */

type Palette = {
  dark: boolean;
  surface: Color;
  accent: Color;
  accent2: Color;
  accent3: Color;
  warm: Color;
};

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => new Color(css.getPropertyValue(name).trim() || fallback);
  const hsl = { h: 0, s: 0, l: 0 };
  color("--bg", "#fbfaf7").getHSL(hsl, SRGBColorSpace);
  return {
    dark: hsl.l < 0.5,
    surface: color("--surface", "#ffffff"),
    accent: color("--accent", "#2f5bd3"),
    accent2: color("--accent-2", "#7c4dff"),
    accent3: color("--accent-3", "#0891b2"),
    warm: color("--warm", "#f59e0b"),
  };
}

/** Draws the "circuit" pattern and layer name on a slab's top face. */
function drawTopFace(
  ctx: CanvasRenderingContext2D,
  kind: number,
  title: string,
  tint: Color,
  dark: boolean,
  font: string,
) {
  const s = ctx.canvas.width;
  const strong = dark ? 0.9 : 0.78;
  const soft = dark ? 0.2 : 0.13;
  ctx.clearRect(0, 0, s, s);

  // Dot grid
  ctx.fillStyle = rgba(tint, dark ? 0.34 : 0.26);
  for (let x = 44; x <= s - 44; x += 32) {
    for (let y = 44; y <= s - 44; y += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Inner frame
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgba(tint, dark ? 0.55 : 0.42);
  ctx.beginPath();
  ctx.roundRect(16, 16, s - 32, s - 32, 28);
  ctx.stroke();

  const box = (x: number, y: number, w: number, h: number, r = 16) => {
    ctx.beginPath();
    ctx.roundRect(x * s, y * s, w * s, h * s, r);
    ctx.fillStyle = rgba(tint, soft);
    ctx.fill();
    ctx.strokeStyle = rgba(tint, strong);
    ctx.stroke();
  };
  const link = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1 * s, y1 * s);
    ctx.lineTo(x2 * s, y2 * s);
    ctx.strokeStyle = rgba(tint, dark ? 0.6 : 0.5);
    ctx.stroke();
  };

  ctx.lineWidth = 3.5;
  switch (kind % 4) {
    case 0: // Interface: screens and a nav bar
      box(0.12, 0.13, 0.34, 0.27);
      box(0.52, 0.13, 0.36, 0.27);
      box(0.12, 0.46, 0.76, 0.15);
      break;
    case 1: // API: rows of endpoints
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) box(0.12 + col * 0.26, 0.13 + row * 0.165, 0.2, 0.105, 22);
      }
      break;
    case 2: // Services: a small mesh of services
      link(0.27, 0.24, 0.73, 0.24);
      link(0.27, 0.24, 0.27, 0.52);
      link(0.73, 0.24, 0.73, 0.52);
      link(0.27, 0.52, 0.73, 0.52);
      link(0.27, 0.24, 0.73, 0.52);
      box(0.14, 0.15, 0.26, 0.18);
      box(0.6, 0.15, 0.26, 0.18);
      box(0.14, 0.43, 0.26, 0.18);
      box(0.6, 0.43, 0.26, 0.18);
      break;
    default: // Data: database cylinders seen from above
      for (const cx of [0.27, 0.5, 0.73]) {
        for (const r of [0.095, 0.055]) {
          ctx.beginPath();
          ctx.arc(cx * s, 0.36 * s, r * s, 0, Math.PI * 2);
          ctx.fillStyle = rgba(tint, soft);
          ctx.fill();
          ctx.strokeStyle = rgba(tint, strong);
          ctx.stroke();
        }
      }
      box(0.14, 0.53, 0.72, 0.08, 20);
      break;
  }

  // Layer name along the front edge
  ctx.fillStyle = rgba(tint, strong);
  ctx.font = `600 46px ${font}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(title, 0.11 * s, 0.86 * s);
}

/* ---------- Scene ---------- */

type Slab = {
  group: Group;
  body: Mesh;
  bodyMat: MeshStandardMaterial;
  topMat: MeshBasicMaterial;
  rimMat: LineBasicMaterial;
  topRimMat: LineBasicMaterial;
  ctx: CanvasRenderingContext2D;
  texture: CanvasTexture;
  label: HTMLDivElement;
  shown: boolean;
  lift: number;
  pulse: number;
};

type Packet = {
  mesh: Mesh;
  glow: Sprite;
  pipe: number;
  phase: "idle" | "down" | "pause" | "up";
  t: number;
  wait: number;
  duration: number;
  lastY: number;
};

/** Builds the scene inside `container` and returns a function that tears it all down. */
export function createStackScene(container: HTMLElement, options: StackSceneOptions): () => void {
  const cls = options.classNames;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = (container.closest("section") as HTMLElement | null) ?? container;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return () => {}; // No WebGL: the hero simply shows without the diagram.
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const labelLayer = document.createElement("div");
  labelLayer.className = cls.labels;
  container.appendChild(labelLayer);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  const root = new Group();
  scene.add(root);

  const ambient = new AmbientLight(0xffffff, 1);
  const keyLight = new DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(5, 9, 1.5);
  const fillLight = new DirectionalLight(0xffffff, 0.45);
  fillLight.position.set(-6, 3, 5);
  scene.add(ambient, keyLight, fillLight);

  const textures: Texture[] = [];
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "monospace";

  /* Slabs */
  const slabGeometry = new RoundedBoxGeometry(SLAB.w, SLAB.h, SLAB.d, 4, SLAB.r);
  const topGeometry = new PlaneGeometry(SLAB.w - 2 * SLAB.r - 0.02, SLAB.d - 2 * SLAB.r - 0.02);
  const rimGeometry = new BufferGeometry().setFromPoints(
    roundedRectPoints(SLAB.w / 2 + 0.004, SLAB.d / 2 + 0.004, SLAB.r, 0),
  );
  const topRimGeometry = new BufferGeometry().setFromPoints(
    roundedRectPoints(SLAB.w / 2 - SLAB.r, SLAB.d / 2 - SLAB.r, 0.03, SLAB.h / 2 + 0.003),
  );

  const slabs: Slab[] = options.layers.map((layer, i) => {
    const group = new Group();
    const bodyMat = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
    const body = new Mesh(slabGeometry, bodyMat);

    const faceCanvas = document.createElement("canvas");
    faceCanvas.width = faceCanvas.height = 512;
    const ctx = faceCanvas.getContext("2d")!;
    const texture = new CanvasTexture(faceCanvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    textures.push(texture);
    const topMat = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
    const top = new Mesh(topGeometry, topMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = SLAB.h / 2 + 0.003;

    const rimMat = new LineBasicMaterial({ transparent: true });
    const topRimMat = new LineBasicMaterial({ transparent: true, opacity: 0.45 });
    group.add(body, top, new LineLoop(rimGeometry, rimMat), new LineLoop(topRimGeometry, topRimMat));
    root.add(group);

    const label = document.createElement("div");
    label.className = cls.label;
    const index = document.createElement("span");
    index.className = cls.index;
    index.textContent = String(i + 1).padStart(2, "0");
    const text = document.createElement("span");
    const name = document.createElement("span");
    name.className = cls.name;
    name.textContent = layer.name;
    const tech = document.createElement("span");
    tech.className = cls.tech;
    tech.textContent = layer.tech;
    text.append(name, tech);
    label.append(index, text);
    labelLayer.appendChild(label);

    return { group, body, bodyMat, topMat, rimMat, topRimMat, ctx, texture, label, shown: false, lift: 0, pulse: 0 };
  });
  const bodies = slabs.map((s) => s.body);
  const n = slabs.length;

  /* Pipes between the layers (plus a short "incoming" run above the top one) */
  const pipePositions = new Float32Array(n * PIPES.length * 2 * 3);
  const pipeGeometry = new BufferGeometry();
  pipeGeometry.setAttribute("position", new BufferAttribute(pipePositions, 3));
  const pipeMat = new LineBasicMaterial({ transparent: true });
  const pipes = new LineSegments(pipeGeometry, pipeMat);
  pipes.frustumCulled = false;
  root.add(pipes);

  /* Packets */
  const glowTexture = radialTexture(128, [
    [0, "rgba(255,255,255,1)"],
    [0.22, "rgba(255,255,255,0.6)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  textures.push(glowTexture);
  const packetGeometry = new SphereGeometry(0.045, 16, 12);
  const requestMat = new MeshBasicMaterial();
  const responseMat = new MeshBasicMaterial();
  const requestGlow = new SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false });
  const responseGlow = new SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false });

  const packets: Packet[] = Array.from({ length: PACKETS }, (_, i) => {
    const mesh = new Mesh(packetGeometry, requestMat);
    const glow = new Sprite(requestGlow);
    glow.scale.setScalar(0.42);
    mesh.add(glow);
    mesh.visible = false;
    root.add(mesh);
    return { mesh, glow, pipe: i % PIPES.length, phase: "idle", t: 0, wait: 0.3 + i * 0.32, duration: 2.2, lastY: 0 };
  });

  /* AI node */
  const orb = new Group();
  const orbGeometry = new IcosahedronGeometry(0.3, 1);
  const orbMat = new MeshStandardMaterial({ flatShading: true, roughness: 0.35, metalness: 0.1, emissiveIntensity: 0.25 });
  const orbWireMat = new LineBasicMaterial({ transparent: true, opacity: 0.9 });
  const orbWire = new LineSegments(new EdgesGeometry(orbGeometry), orbWireMat);
  orbWire.scale.setScalar(1.004);
  const ringMat = new LineBasicMaterial({ transparent: true, opacity: 0.7 });
  const ring = new LineLoop(
    new BufferGeometry().setFromPoints(
      Array.from({ length: 64 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        return new Vector3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5);
      }),
    ),
    ringMat,
  );
  ring.rotation.set(1.05, 0, 0.35);
  const orbGlowMat = new SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false });
  const orbGlow = new Sprite(orbGlowMat);
  orbGlow.scale.setScalar(1.9);
  const orbCore = new Mesh(orbGeometry, orbMat);
  orbCore.add(orbWire);
  orb.add(orbGlow, orbCore, ring);
  orb.scale.setScalar(0.0001);
  root.add(orb);

  const aiLabel = document.createElement("div");
  aiLabel.className = `${cls.label} ${cls.ai}`;
  const aiName = document.createElement("span");
  aiName.className = cls.name;
  aiName.textContent = options.ai.name;
  const aiTech = document.createElement("span");
  aiTech.className = cls.tech;
  aiTech.textContent = options.ai.tech;
  const aiText = document.createElement("span");
  aiText.append(aiName, aiTech);
  aiLabel.append(aiText);
  labelLayer.appendChild(aiLabel);

  // Packets between the AI node and the API layer
  const aiPacketMats = { out: new MeshBasicMaterial(), back: new MeshBasicMaterial() };
  const aiGlowMats = {
    out: new SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false }),
    back: new SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false }),
  };
  const aiPacket = new Mesh(packetGeometry, aiPacketMats.out);
  const aiPacketGlow = new Sprite(aiGlowMats.out);
  aiPacketGlow.scale.setScalar(0.42);
  aiPacket.add(aiPacketGlow);
  aiPacket.visible = false;
  root.add(aiPacket);
  const aiCurve = new QuadraticBezierCurve3(new Vector3(), new Vector3(), new Vector3());
  const aiState = { t: 0, wait: 1.2, outbound: true };
  const apiIndex = Math.min(1, n - 1);

  /* Soft shadow (light theme) or light pool (dark theme) under the stack */
  const shadowTexture = radialTexture(256, [
    [0, "rgba(255,255,255,0.9)"],
    [0.45, "rgba(255,255,255,0.35)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  textures.push(shadowTexture);
  const shadowMat = new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false });
  const shadow = new Mesh(new PlaneGeometry(5.4, 5.4), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);

  /* ---------- Theme ---------- */

  let palette = readPalette();
  function applyPalette() {
    palette = readPalette();
    const { dark } = palette;
    slabs.forEach((slab, i) => {
      const tint = palette.accent.clone().lerp(palette.accent2, n > 1 ? i / (n - 1) : 0);
      const base = dark ? new Color("#171922") : palette.surface.clone();
      slab.bodyMat.color.copy(base.lerp(tint, dark ? 0.12 : 0.05));
      slab.bodyMat.emissive.copy(tint);
      slab.rimMat.color.copy(tint);
      slab.topRimMat.color.copy(tint);
      drawTopFace(slab.ctx, i, options.layers[i].name.toUpperCase(), tint, dark, font);
      slab.texture.needsUpdate = true;
    });
    pipeMat.color.copy(dark ? palette.accent3 : palette.accent);
    pipeMat.opacity = dark ? 0.4 : 0.32;

    requestMat.color.copy(palette.accent3);
    responseMat.color.copy(palette.warm);
    requestGlow.color.copy(palette.accent3);
    responseGlow.color.copy(palette.warm);
    aiPacketMats.out.color.copy(palette.accent2);
    aiPacketMats.back.color.copy(palette.accent3);
    aiGlowMats.out.color.copy(palette.accent2);
    aiGlowMats.back.color.copy(palette.accent3);

    const blending = dark ? AdditiveBlending : NormalBlending;
    for (const m of [requestGlow, responseGlow, aiGlowMats.out, aiGlowMats.back]) {
      m.blending = blending;
      m.opacity = dark ? 0.95 : 0.6;
    }
    orbGlowMat.blending = blending;
    orbGlowMat.color.copy(palette.accent2);
    orbGlowMat.opacity = dark ? 0.55 : 0.3;

    orbMat.color.copy((dark ? new Color("#1c1730") : palette.surface.clone()).lerp(palette.accent2, dark ? 0.4 : 0.22));
    orbMat.emissive.copy(palette.accent2);
    orbWireMat.color.copy(palette.accent2);
    ringMat.color.copy(palette.accent3);

    shadowMat.blending = blending;
    shadowMat.color.copy(dark ? palette.accent : new Color("#1c2440"));
    shadowMat.opacity = dark ? 0.28 : 0.2;

    ambient.intensity = dark ? 0.6 : 1.05;
    keyLight.intensity = dark ? 1.25 : 1.5;
    dirty = true;
  }

  /* ---------- Input ---------- */

  const pointerTarget = new Vector2();
  const parallax = new Vector2();
  const pointerNdc = new Vector2();
  const raycaster = new Raycaster();
  let overCanvas = false;
  let hovered = -1;
  let dragging = false;
  let lastX = 0;
  let dragTurn = 0;

  function setHovered(index: number) {
    if (index === hovered) return;
    if (hovered >= 0) slabs[hovered].label.classList.remove(cls.active);
    hovered = index;
    if (hovered >= 0) slabs[hovered].label.classList.add(cls.active);
    dirty = true;
  }

  function pick() {
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster.intersectObjects(bodies, false)[0];
    setHovered(hit ? bodies.indexOf(hit.object as Mesh) : -1);
  }

  function onHeroMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const r = hero.getBoundingClientRect();
    pointerTarget.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  }
  function onHeroLeave() {
    pointerTarget.set(0, 0);
  }
  function onStageMove(e: PointerEvent) {
    const r = container.getBoundingClientRect();
    pointerNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    overCanvas = true;
    if (dragging) {
      dragTurn = clamp(dragTurn + (e.clientX - lastX) * 0.008, -0.95, 0.95);
      lastX = e.clientX;
    } else if (e.pointerType === "mouse") {
      pick();
    }
    dirty = true;
  }
  function onStageLeave() {
    overCanvas = false;
    setHovered(-1);
  }
  function onStageDown(e: PointerEvent) {
    if (e.button !== 0) return;
    dragging = true;
    lastX = e.clientX;
    container.dataset.dragging = "true";
    container.setPointerCapture(e.pointerId);
  }
  function onStageUp(e: PointerEvent) {
    dragging = false;
    delete container.dataset.dragging;
    if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId);
    if (e.pointerType !== "mouse") overCanvas = false;
  }

  hero.addEventListener("pointermove", onHeroMove, { passive: true });
  hero.addEventListener("pointerleave", onHeroLeave);
  container.addEventListener("pointermove", onStageMove, { passive: true });
  container.addEventListener("pointerleave", onStageLeave);
  container.addEventListener("pointerdown", onStageDown);
  container.addEventListener("pointerup", onStageUp);
  container.addEventListener("pointercancel", onStageUp);

  /* ---------- Size, visibility, theme changes ---------- */

  let width = 1;
  let height = 1;
  const lookTarget = new Vector3();
  const probe = new Vector3();

  function aimCamera(distance: number, shiftRight: number, shiftUp: number) {
    lookTarget.copy(SCREEN_RIGHT).multiplyScalar(shiftRight);
    lookTarget.y = shiftUp;
    camera.position.copy(VIEW_DIR).multiplyScalar(distance).add(lookTarget);
    camera.lookAt(lookTarget);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
  }

  /** Screen position (px) of a world point. */
  function toScreen(x: number, y: number, z: number) {
    probe.set(x, y, z).project(camera);
    return { x: (probe.x * 0.5 + 0.5) * width, y: (-probe.y * 0.5 + 0.5) * height };
  }

  /**
   * Frames the resting diagram so the AI node on the left and the layer labels on the right
   * both fit inside the box, whatever its size: zooms out if needed, then centers it.
   */
  function fitCamera() {
    const labelSpace = Math.max(0, ...slabs.map((s) => s.label.offsetWidth)) + 14;
    const pad = 12;
    const topY = ((n - 1) / 2) * REST_SPREAD;
    const bottomY = -topY;
    const orb = { x: ORB_OFFSET.x, y: topY + ORB_OFFSET.y, z: ORB_OFFSET.z };
    let distance = 11;
    let shiftRight = 0.8;
    let shiftUp = 0.3;

    for (let pass = 0; pass < 4; pass++) {
      aimCamera(distance, shiftRight, shiftUp);
      const ppu = height / (2 * distance * Math.tan((FOV * Math.PI) / 360)); // px per world unit
      const orbCenter = toScreen(orb.x, orb.y, orb.z);
      const orbRadius = 0.55 * ppu;
      const right = Math.max(
        toScreen(SLAB.w / 2, topY, -SLAB.d / 2).x,
        toScreen(SLAB.w / 2, bottomY, -SLAB.d / 2).x,
      );
      const left = Math.min(
        orbCenter.x - Math.max(orbRadius, aiLabel.offsetWidth / 2),
        toScreen(-SLAB.w / 2, bottomY, SLAB.d / 2).x,
      );
      const top = orbCenter.y - orbRadius - aiLabel.offsetHeight - 6;
      const bottom = toScreen(SLAB.w / 2, bottomY - SLAB.h, SLAB.d / 2).y + 0.25 * ppu;

      const contentW = right + labelSpace - left;
      const contentH = bottom - top;
      const scale = Math.max(contentW / (width - 2 * pad), contentH / (height - 2 * pad));
      if (scale > 1 || pass === 0) distance *= Math.max(scale, 0.82);

      const dx = (left + right + labelSpace) / 2 - width / 2;
      const dy = (top + bottom) / 2 - height / 2;
      shiftRight += dx / ppu;
      shiftUp -= dy / ppu;
    }
    aimCamera(distance, shiftRight, shiftUp);
  }

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    fitCamera();
    dirty = true;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  let inView = true;
  const intersection = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      dirty = true;
    },
    { rootMargin: "120px" },
  );
  intersection.observe(container);

  const themeObserver = new MutationObserver(applyPalette);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  darkQuery.addEventListener("change", applyPalette);

  let disposed = false;
  // Redraw the layer names once the page's mono font is ready.
  document.fonts?.ready.then(
    () => {
      if (disposed) return;
      applyPalette();
      resize(); // label widths change once the real font is in
    },
    () => {},
  );

  /* ---------- Animation ---------- */

  let dirty = true;
  let elapsed = reduceMotion ? 100 : 0; // reduced motion: skip the intro entirely
  let spread = REST_SPREAD;

  function scrollProgress() {
    const r = hero.getBoundingClientRect();
    return clamp(-r.top / Math.max(r.height * 0.85, 1), 0, 1);
  }

  function slabY(i: number) {
    return slabs[i].group.position.y;
  }

  function updatePackets(dt: number) {
    const topY = slabY(0) + 0.8;
    const bottomY = slabY(n - 1);
    for (const p of packets) {
      if (p.phase === "idle") {
        p.wait -= dt;
        if (p.wait > 0) continue;
        p.phase = "down";
        p.t = 0;
        p.pipe = Math.floor(Math.random() * PIPES.length);
        p.duration = 1.9 + Math.random() * 0.9;
        p.mesh.material = requestMat;
        p.glow.material = requestGlow;
        p.mesh.visible = true;
        p.lastY = topY;
      } else if (p.phase === "pause") {
        p.wait -= dt;
        if (p.wait <= 0) {
          p.phase = "up";
          p.t = 0;
          p.mesh.material = responseMat;
          p.glow.material = responseGlow;
        }
        continue;
      }

      const going = p.phase === "down";
      p.t = Math.min(1, p.t + dt / (going ? p.duration : p.duration * 0.85));
      const eased = easeInOutSine(p.t);
      const y = going ? lerp(topY, bottomY, eased) : lerp(bottomY, topY, eased);
      const [px, pz] = PIPES[p.pipe];
      p.mesh.position.set(px, y, pz);
      // Grow in when a request starts, shrink away when its response arrives back on top.
      const fade = going ? Math.min(1, p.t * 6) : Math.min(1, (1 - p.t) * 6);
      p.mesh.scale.setScalar(Math.max(0.001, fade));

      // Light up each layer as a packet passes through it
      for (let i = 0; i < n; i++) {
        const sy = slabY(i);
        if ((p.lastY - sy) * (y - sy) <= 0 && p.lastY !== y) slabs[i].pulse = 1;
      }
      p.lastY = y;

      if (p.t >= 1) {
        if (going) {
          p.phase = "pause";
          p.wait = 0.25;
        } else {
          p.phase = "idle";
          p.wait = 0.2 + Math.random() * 1.3;
          p.mesh.visible = false;
        }
      }
    }
  }

  const orbBase = new Vector3();
  const apiPoint = new Vector3();
  function updateAi(dt: number, time: number) {
    orbBase.copy(ORB_OFFSET);
    orbBase.y += slabY(0) + Math.sin(time * 1.4) * 0.07;
    orb.position.copy(orbBase);
    orbCore.rotation.y += dt * 0.5;
    orbCore.rotation.x += dt * 0.2;
    ring.rotation.y -= dt * 0.6;

    if (aiState.wait > 0) {
      aiState.wait -= dt;
      aiPacket.visible = false;
      return;
    }
    apiPoint.set(-1.05, slabY(apiIndex), 1.05);
    const from = aiState.outbound ? orbBase : apiPoint;
    const to = aiState.outbound ? apiPoint : orbBase;
    aiCurve.v0.copy(from);
    aiCurve.v1.set(-1.95, (orbBase.y + apiPoint.y) / 2 + 0.15, 1.95);
    aiCurve.v2.copy(to);
    aiState.t = Math.min(1, aiState.t + dt / 1.05);
    aiCurve.getPoint(easeInOutSine(aiState.t), aiPacket.position);
    aiPacket.material = aiState.outbound ? aiPacketMats.out : aiPacketMats.back;
    aiPacketGlow.material = aiState.outbound ? aiGlowMats.out : aiGlowMats.back;
    aiPacket.visible = true;
    if (aiState.t >= 1) {
      if (aiState.outbound) slabs[apiIndex].pulse = 1;
      aiState.outbound = !aiState.outbound;
      aiState.t = 0;
      aiState.wait = aiState.outbound ? 1.1 : 0.2;
    }
  }

  function update(dt: number) {
    const time = elapsed;
    const animate = !reduceMotion;

    parallax.x = animate ? damp(parallax.x, pointerTarget.x, 4, dt) : 0;
    parallax.y = animate ? damp(parallax.y, pointerTarget.y, 4, dt) : 0;
    if (!dragging && animate) dragTurn = damp(dragTurn, 0, 2.2, dt);

    const scrolled = animate ? scrollProgress() : 0;
    const spreadTarget =
      REST_SPREAD + (animate ? Math.sin(time * 0.9) * 0.04 : 0) + scrolled * 0.5 + (overCanvas && animate ? 0.1 : 0);
    spread = animate ? damp(spread, spreadTarget, 5, dt) : spreadTarget;

    root.rotation.y = clamp(parallax.x * 0.32 + dragTurn + scrolled * 0.35, -MAX_TURN, MAX_TURN);
    root.rotation.x = parallax.y * 0.06;

    let introDone = true;
    slabs.forEach((slab, i) => {
      const order = n - 1 - i; // the bottom layer lands first
      const intro = clamp((time - 0.15 - order * 0.15) / 0.8, 0, 1);
      if (intro < 1) introDone = false;
      slab.group.visible = intro > 0;
      slab.group.scale.setScalar(intro < 1 ? 0.88 + 0.12 * easeOutBack(intro) : 1);
      slab.lift = animate ? damp(slab.lift, hovered === i ? 0.17 : 0, 10, dt) : hovered === i ? 0.17 : 0;
      slab.group.position.y = ((n - 1) / 2 - i) * spread + slab.lift + (1 - easeOutCubic(intro)) * 2.6;

      slab.pulse = Math.max(0, slab.pulse - dt * 2.4);
      const glow = Math.max(slab.pulse * 0.8, hovered === i ? 1 : 0);
      slab.rimMat.opacity = 0.5 + 0.5 * glow;
      slab.topMat.opacity = 0.82 + 0.18 * glow;
      slab.bodyMat.emissiveIntensity = (palette.dark ? 0.1 : 0.02) + 0.22 * glow;

      if (!slab.shown && intro > 0.6) {
        slab.shown = true;
        slab.label.classList.add(cls.visible);
      }
    });

    // Pipes
    let k = 0;
    for (let g = 0; g < n; g++) {
      const top = g === 0 ? slabY(0) + 0.8 : slabY(g - 1) - SLAB.h / 2;
      const bottom = slabY(g) + SLAB.h / 2;
      for (const [px, pz] of PIPES) {
        pipePositions.set([px, top, pz, px, bottom, pz], k);
        k += 6;
      }
    }
    pipeGeometry.attributes.position.needsUpdate = true;
    pipes.visible = introDone;

    // AI node pops in after the layers
    const orbIntro = clamp((time - 0.25 - n * 0.15 - 0.2) / 0.6, 0, 1);
    orb.scale.setScalar(Math.max(0.0001, easeOutBack(orbIntro)));
    if (orbIntro > 0.5 && !aiLabel.classList.contains(cls.visible)) aiLabel.classList.add(cls.visible);

    if (animate && introDone) {
      updatePackets(dt);
      updateAi(dt, time);
    } else {
      updateAi(0, time);
      aiPacket.visible = false;
    }

    shadow.position.y = slabY(n - 1) - 0.55;
  }

  const anchor = new Vector3();
  /** Moves an HTML label to a projected 3D point; `align` is the CSS translate applied after. */
  function placeLabel(el: HTMLElement, world: Vector3, offsetX: number, offsetY: number, align: string) {
    world.project(camera);
    const x = (world.x * 0.5 + 0.5) * width + offsetX;
    const y = (-world.y * 0.5 + 0.5) * height + offsetY;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ${align}`;
  }
  function updateLabels() {
    for (const slab of slabs) {
      placeLabel(slab.label, slab.group.localToWorld(anchor.copy(LABEL_ANCHOR)), 6, 0, "translateY(-50%)");
    }
    // AI label sits centered above its node
    const ppu = height / (2 * camera.position.distanceTo(lookTarget) * Math.tan((FOV * Math.PI) / 360));
    placeLabel(aiLabel, orb.localToWorld(anchor.set(0, 0, 0)), 0, -0.55 * ppu - 4, "translate(-50%, -100%)");
  }

  let raf = 0;
  let last = performance.now();
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!inView || document.hidden) return;
    if (reduceMotion && !dirty) return;
    elapsed += dt;
    update(dt);
    renderer.render(scene, camera);
    updateLabels();
    dirty = false;
  }

  applyPalette();
  resize();
  raf = requestAnimationFrame(frame);

  /* ---------- Teardown ---------- */

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    intersection.disconnect();
    themeObserver.disconnect();
    darkQuery.removeEventListener("change", applyPalette);
    hero.removeEventListener("pointermove", onHeroMove);
    hero.removeEventListener("pointerleave", onHeroLeave);
    container.removeEventListener("pointermove", onStageMove);
    container.removeEventListener("pointerleave", onStageLeave);
    container.removeEventListener("pointerdown", onStageDown);
    container.removeEventListener("pointerup", onStageUp);
    container.removeEventListener("pointercancel", onStageUp);

    const materials = new Set<Material>();
    scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof LineSegments || object instanceof LineLoop) {
        object.geometry.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach((m) => materials.add(m));
      } else if (object instanceof Sprite) {
        materials.add(object.material);
      }
    });
    for (const m of [requestMat, responseMat, requestGlow, responseGlow, aiPacketMats.out, aiPacketMats.back]) materials.add(m);
    for (const m of [aiGlowMats.out, aiGlowMats.back]) materials.add(m);
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    canvas.remove();
    labelLayer.remove();
  };
}
