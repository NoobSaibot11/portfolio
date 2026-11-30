/**
 * Particle morph for the Toolkit section.
 *
 * About 14,000 points blend between procedurally generated shapes (a server rack, database
 * cylinders, a neural sphere, the `</>` glyph and an infinity loop) as the page scrolls.
 * The blending runs in a vertex shader: each particle has its own delay, so shapes dissolve
 * and re-form instead of sliding. Particles scatter away from the cursor, drift gently, and
 * fly in from far away the first time the section appears.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";

export type MorphShape = "server" | "database" | "neural" | "code" | "loop";

export type ParticleMorph = {
  /** 0 = first shape, 1 = second, ...; fractions blend between neighbours. */
  setProgress(progress: number): void;
  dispose(): void;
};

/* ---------- Shape generation ---------- */

type Rand = () => number;

/** Small seeded random generator so shapes look the same on every visit. */
function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (rand: Rand) => {
  const u = Math.max(rand(), 1e-6);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
};

/** Writes `count` points into `out` from index `start` using `make`. */
function fill(out: Float32Array, start: number, count: number, make: (i: number) => [number, number, number]) {
  for (let i = 0; i < count && start + i < out.length / 3; i++) {
    const [x, y, z] = make(i);
    out[(start + i) * 3] = x;
    out[(start + i) * 3 + 1] = y;
    out[(start + i) * 3 + 2] = z;
  }
  return start + count;
}

/** A random point on the surface of an axis-aligned box. */
function onBox(rand: Rand, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): [number, number, number] {
  const areas = [sy * sz, sy * sz, sx * sz, sx * sz, sx * sy, sx * sy];
  let pick = rand() * areas.reduce((a, b) => a + b, 0);
  let face = 0;
  while (pick > areas[face]) pick -= areas[face++];
  const u = rand() - 0.5;
  const v = rand() - 0.5;
  switch (face) {
    case 0: return [cx + sx / 2, cy + u * sy, cz + v * sz];
    case 1: return [cx - sx / 2, cy + u * sy, cz + v * sz];
    case 2: return [cx + u * sx, cy + sy / 2, cz + v * sz];
    case 3: return [cx + u * sx, cy - sy / 2, cz + v * sz];
    case 4: return [cx + u * sx, cy + v * sy, cz + sz / 2];
    default: return [cx + u * sx, cy + v * sy, cz - sz / 2];
  }
}

function serverShape(count: number, rand: Rand) {
  const out = new Float32Array(count * 3);
  const units = [0.86, 0, -0.86];
  const per = Math.floor(count / units.length);
  let at = 0;
  units.forEach((cy, unit) => {
    const n = unit === units.length - 1 ? count - at : per;
    const shell = Math.floor(n * 0.6);
    const bays = Math.floor(n * 0.25);
    at = fill(out, at, shell, () => onBox(rand, 0, cy, 0, 2.7, 0.62, 1.5));
    // Drive bays: three lines across the front
    at = fill(out, at, bays, () => [-1.15 + rand() * 1.55, cy + (Math.floor(rand() * 3) - 1) * 0.13, 0.76]);
    // Status lights on the right of the front
    at = fill(out, at, n - shell - bays, () => {
      const x = rand() < 0.5 ? 0.78 : 1.0;
      return [x + gauss(rand) * 0.025, cy + gauss(rand) * 0.025, 0.77];
    });
  });
  return out;
}

function databaseShape(count: number, rand: Rand) {
  const out = new Float32Array(count * 3);
  const discs = [0.88, 0, -0.88];
  const R = 1.1;
  const H = 0.6;
  const per = Math.floor(count / discs.length);
  let at = 0;
  discs.forEach((cy, d) => {
    const n = d === discs.length - 1 ? count - at : per;
    const side = Math.floor(n * 0.5);
    const rim = Math.floor(n * 0.3);
    at = fill(out, at, side, () => {
      const a = rand() * Math.PI * 2;
      return [Math.cos(a) * R, cy + (rand() - 0.5) * H, Math.sin(a) * R];
    });
    at = fill(out, at, rim, () => {
      const a = rand() * Math.PI * 2;
      const r = R + gauss(rand) * 0.012;
      return [Math.cos(a) * r, cy + H / 2, Math.sin(a) * r];
    });
    at = fill(out, at, n - side - rim, () => {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * R;
      return [Math.cos(a) * r, cy + H / 2, Math.sin(a) * r];
    });
  });
  return out;
}

function neuralShape(count: number, rand: Rand) {
  const out = new Float32Array(count * 3);
  const shell = Math.floor(count * 0.6);
  const rings = Math.floor(count * 0.26);
  let at = 0;
  // Even spread over a sphere (golden-angle spiral), slightly roughened
  at = fill(out, at, shell, (i) => {
    const y = 1 - (2 * (i + 0.5)) / shell;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const s = 1.28 + gauss(rand) * 0.02;
    return [Math.cos(a) * r * s, y * s, Math.sin(a) * r * s];
  });
  // Two tilted orbits
  at = fill(out, at, rings, (i) => {
    const a = rand() * Math.PI * 2;
    const r = 1.95 + gauss(rand) * 0.015;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    return i % 2 === 0 ? [x, z * Math.sin(1.1), z * Math.cos(1.1)] : [x * Math.cos(-0.9), x * Math.sin(-0.9) + z * 0.2, z];
  });
  // Dense core
  fill(out, at, count - shell - rings, () => [gauss(rand) * 0.28, gauss(rand) * 0.28, gauss(rand) * 0.28]);
  return out;
}

function codeShape(count: number, rand: Rand, font: string) {
  const out = new Float32Array(count * 3);
  const W = 600;
  const H = 240;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 200px ${font}`;
  ctx.fillText("</>", W / 2, H / 2 + 8);
  const data = ctx.getImageData(0, 0, W, H).data;
  const filled: number[] = [];
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 128) filled.push(x, y);
  }
  if (filled.length === 0) return neuralShape(count, rand); // canvas unavailable
  fill(out, 0, count, () => {
    const k = Math.floor(rand() * (filled.length / 2)) * 2;
    const x = ((filled[k] + rand() * 2) / W - 0.5) * 4.3;
    const y = -((filled[k + 1] + rand() * 2) / H - 0.5) * 1.72;
    return [x, y, (rand() - 0.5) * 0.5];
  });
  return out;
}

function loopShape(count: number, rand: Rand) {
  const out = new Float32Array(count * 3);
  // Infinity sign (lemniscate) with a slight twist in depth, wrapped in a tube
  const curve = (t: number): [number, number, number] => {
    const s = Math.sin(t);
    const c = Math.cos(t);
    const d = 1 + s * s;
    return [(2.05 * c) / d, (2.05 * s * c) / d, 0.42 * s];
  };
  fill(out, 0, count, () => {
    const t = rand() * Math.PI * 2;
    const p = curve(t);
    const q = curve(t + 0.001);
    // Frame around the curve: tangent, then two perpendicular directions
    let tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    let nx = -ty, ny = tx, nz = 0; // perpendicular in the drawing plane
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const a = rand() * Math.PI * 2;
    const r = 0.2 + gauss(rand) * 0.012;
    return [
      p[0] + (nx * Math.cos(a) + bx * Math.sin(a)) * r,
      p[1] + (ny * Math.cos(a) + by * Math.sin(a)) * r,
      p[2] + (nz * Math.cos(a) + bz * Math.sin(a)) * r,
    ];
  });
  return out;
}

function makeShape(shape: MorphShape, count: number, seed: number, font: string) {
  const rand = seeded(seed);
  switch (shape) {
    case "server": return serverShape(count, rand);
    case "database": return databaseShape(count, rand);
    case "neural": return neuralShape(count, rand);
    case "code": return codeShape(count, rand, font);
    default: return loopShape(count, rand);
  }
}

/** Shuffles points so neighbours in one shape land far apart in the next: better dissolves. */
function shuffle(points: Float32Array, rand: Rand) {
  const n = points.length / 3;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    for (let k = 0; k < 3; k++) {
      const tmp = points[i * 3 + k];
      points[i * 3 + k] = points[j * 3 + k];
      points[j * 3 + k] = tmp;
    }
  }
  return points;
}

/* ---------- Shaders ---------- */

const vertexShader = /* glsl */ `
  uniform float uMix;
  uniform float uTime;
  uniform float uSize;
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
    // Each particle starts its move at a slightly different time
    float t = clamp((uMix - aRand * 0.4) / 0.6, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(position, aTo, t);

    // Swing outward mid-flight so shapes dissolve and re-form
    float flight = sin(t * 3.14159265);
    p += normalize(p + vec3(0.0001, 0.0002, 0.0003)) * flight * (0.3 + aRand * 0.5);

    // Gentle drift
    p += uMotion * 0.02 * vec3(
      sin(uTime * 1.1 + aRand * 31.0),
      cos(uTime * 0.9 + aRand * 17.0),
      sin(uTime * 1.3 + aRand * 11.0)
    );

    // Fly in from far away the first time
    float intro = clamp((uIntro - aRand * 0.35) / 0.65, 0.0, 1.0);
    intro = 1.0 - pow(1.0 - intro, 3.0);
    p = mix(aScatter, p, intro);

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * view;

    // Push away from the cursor (screen space)
    vec2 ndc = clip.xy / clip.w;
    vec2 diff = (ndc - uMouse) * vec2(uAspect, 1.0);
    float dist = length(diff);
    float force = uMouseStrength * smoothstep(0.38, 0.0, dist);
    ndc += normalize(diff + 1e-5) / vec2(uAspect, 1.0) * force * 0.16;
    clip.xy = ndc * clip.w;
    gl_Position = clip;

    gl_PointSize = uSize * aSize * (1.0 + force * 1.2) * uPixelRatio / -view.z;

    // Colour sweeps across the shape; a few particles take the third accent
    float k = clamp(p.x * 0.2 + p.y * 0.14 + 0.5, 0.0, 1.0);
    vColor = mix(uColorA, uColorB, k);
    vColor = mix(vColor, uColorC, step(0.86, aRand));
    vAlpha = (0.55 + 0.45 * (1.0 - flight)) * intro;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = pow(smoothstep(0.5, 0.0, d), 1.5);
    gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

/* ---------- Scene ---------- */

function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => new Color(css.getPropertyValue(name).trim() || fallback);
  const hsl = { h: 0, s: 0, l: 0 };
  color("--bg", "#fbfaf7").getHSL(hsl, SRGBColorSpace);
  return {
    dark: hsl.l < 0.5,
    a: color("--accent", "#2f5bd3"),
    b: color("--accent-2", "#7c4dff"),
    c: color("--accent-3", "#0891b2"),
  };
}

export function createParticleMorph(container: HTMLElement, options: { shapes: MorphShape[] }): ParticleMorph {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = window.matchMedia("(max-width: 900px)").matches;
  const count = small ? 9000 : 14000;
  const host = (container.closest("section") as HTMLElement | null) ?? container;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "monospace";

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
  } catch {
    return { setProgress() {}, dispose() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 100);

  /* Shapes */
  const shapeNames = options.shapes.length > 0 ? options.shapes : (["neural"] as MorphShape[]);
  const shuffleRand = seeded(7);
  const shapes = shapeNames.map((name, i) => shuffle(makeShape(name, count, 11 + i * 97, font), shuffleRand));

  /* Geometry: current shape in `position`, next in `aTo` */
  const geometry = new BufferGeometry();
  const from = new Float32Array(shapes[0]);
  const to = new Float32Array(shapes[Math.min(1, shapes.length - 1)]);
  const scatter = new Float32Array(count * 3);
  const rands = new Float32Array(count);
  const sizes = new Float32Array(count);
  const rand = seeded(3);
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 6 + rand() * 6;
    scatter[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    scatter[i * 3 + 1] = Math.cos(phi) * r;
    scatter[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 4;
    rands[i] = rand();
    sizes[i] = 0.55 + Math.pow(rand(), 3) * 1.4;
  }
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
    uniforms: {
      uMix: { value: 0 },
      uTime: { value: 0 },
      uSize: { value: 28 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uMotion: { value: reduceMotion ? 0 : 1 },
      uIntro: { value: reduceMotion ? 1 : 0 },
      uAspect: { value: 1 },
      uMouse: { value: new Vector2(10, 10) },
      uMouseStrength: { value: 0 },
      uColorA: { value: new Color() },
      uColorB: { value: new Color() },
      uColorC: { value: new Color() },
      uOpacity: { value: 1 },
    },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  function applyPalette() {
    const p = readPalette();
    material.uniforms.uColorA.value.copy(p.a);
    material.uniforms.uColorB.value.copy(p.b);
    material.uniforms.uColorC.value.copy(p.c);
    material.blending = p.dark ? AdditiveBlending : NormalBlending;
    material.uniforms.uOpacity.value = p.dark ? 0.85 : 0.9;
    material.uniforms.uSize.value = p.dark ? 28 : 24;
    dirty = true;
  }

  /* Progress → which two shapes and how far between them */
  let shownFrom = 0;
  let shownTo = Math.min(1, shapes.length - 1);
  let targetMix = 0;
  function setProgress(progress: number) {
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
    // Hold each shape while its text is centred; morph in between
    const eased = Math.min(Math.max((local - 0.22) / 0.56, 0), 1);
    targetMix = reduceMotion ? (local < 0.5 ? 0 : 1) : eased;
    dirty = true;
  }

  /* Pointer */
  const mouse = new Vector2(10, 10);
  let mouseInside = false;
  function onMove(e: PointerEvent) {
    if (e.pointerType === "touch" || reduceMotion) return;
    const r = container.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -((e.clientY - r.top) / r.height) * 2 + 1;
    mouseInside = Math.abs(x) <= 1.1 && Math.abs(y) <= 1.1;
    mouse.set(x, y);
  }
  function onLeave() {
    mouseInside = false;
  }
  host.addEventListener("pointermove", onMove, { passive: true });
  host.addEventListener("pointerleave", onLeave);

  /* Size and visibility */
  let width = 1;
  let height = 1;
  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    // Keep a ~2.2-unit radius in view whatever the box's shape
    const half = Math.tan((35 * Math.PI) / 360);
    camera.position.set(0, 0, Math.max(2.05 / half, 2.3 / (half * aspect)) + 0.3);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    material.uniforms.uAspect.value = aspect;
    dirty = true;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  let inView = false;
  let introStarted = reduceMotion;
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) introStarted = true;
    dirty = true;
  });
  visibility.observe(container);

  const themeObserver = new MutationObserver(applyPalette);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  darkQuery.addEventListener("change", applyPalette);

  // Redraw the </> once the page font has loaded
  let disposed = false;
  document.fonts?.ready.then(
    () => {
      if (disposed) return;
      shapeNames.forEach((name, i) => {
        if (name !== "code") return;
        shapes[i] = shuffle(makeShape(name, count, 11 + i * 97, font), seeded(100 + i));
        if (i === shownFrom) from.set(shapes[i]);
        if (i === shownTo) to.set(shapes[i]);
        fromAttr.needsUpdate = true;
        toAttr.needsUpdate = true;
      });
      dirty = true;
    },
    () => {},
  );

  /* Loop */
  let dirty = true;
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let mix = 0;
  let strength = 0;
  let turn = 0;
  let tilt = 0;

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!inView || document.hidden) return;
    if (reduceMotion && !dirty) return;

    time += dt;
    const u = material.uniforms;
    mix = reduceMotion ? targetMix : mix + (targetMix - mix) * (1 - Math.exp(-dt * 6));
    u.uMix.value = mix;
    u.uTime.value = time;
    if (introStarted && u.uIntro.value < 1) u.uIntro.value = Math.min(1, u.uIntro.value + dt / 1.8);
    strength += ((mouseInside ? 1 : 0) - strength) * (1 - Math.exp(-dt * 5));
    u.uMouseStrength.value = strength;
    u.uMouse.value.lerp(mouse, 1 - Math.exp(-dt * 12));

    // Sway rather than spin, so text-like shapes stay readable
    const swayTarget = reduceMotion ? 0 : Math.sin(time * 0.35) * 0.45 + (mouseInside ? mouse.x * 0.25 : 0);
    const tiltTarget = reduceMotion ? 0 : Math.sin(time * 0.27) * 0.12 - (mouseInside ? mouse.y * 0.12 : 0);
    turn += (swayTarget - turn) * (1 - Math.exp(-dt * 2));
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 2));
    points.rotation.set(tilt, turn, 0);

    renderer.render(scene, camera);
    dirty = false;
  }

  applyPalette();
  resize();
  raf = requestAnimationFrame(frame);

  return {
    setProgress,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      resizeObserver.disconnect();
      visibility.disconnect();
      themeObserver.disconnect();
      darkQuery.removeEventListener("change", applyPalette);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
