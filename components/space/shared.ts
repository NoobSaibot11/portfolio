/**
 * Pieces shared by the space scene: the colour palette, GLSL noise, and textures drawn
 * on 2D canvases (glows, nebula clouds, text labels) so nothing has to be downloaded.
 */
import {
  CanvasTexture,
  Color,
  SRGBColorSpace,
  type Camera,
  type Group,
  type Material,
  type Texture,
  type Vector3,
} from "three";

/* ---------- Palette (the site is always dark here) ---------- */

export const PALETTE = {
  space: new Color("#04050a"),
  accent: new Color("#7ea2ff"),
  accent2: new Color("#b39dff"),
  accent3: new Color("#5eead4"),
  warm: new Color("#fbbf24"),
  hot: new Color("#fff1d6"),
  danger: new Color("#ff6b6b"),
  white: new Color("#ffffff"),
};

/* ---------- Shared types ---------- */

export type StationContext = {
  center: Vector3;
  camera: Camera;
  small: boolean;
  reduceMotion: boolean;
  pixelRatio: number;
  glow: Texture;
  font: string;
};

export type Station = {
  group: Group;
  /**
   * @param time  seconds since start
   * @param dt    seconds since last frame
   * @param near  1 when the camera is parked here, falling to 0 a full stop away
   * @param fade  how visible the station is (0..1); materials the station animates itself
   *              (marked userData.dynamic) must multiply their opacity by it
   */
  update(time: number, dt: number, near: number, fade: number): void;
  dispose(): void;
};

/**
 * Lets the world fade a whole station in and out. Every material under `group` gets its
 * opacity scaled (custom shaders use a `uFade` uniform instead). Materials a station
 * animates itself are marked `userData.dynamic` and skipped here. Opaque materials are
 * switched to transparent only while partly faded, so they sort normally at rest.
 */
export function createFader(group: Group) {
  type Faded = Material & { uniforms?: Record<string, { value: unknown }> };
  const items: Array<{ material: Faded; base: number; opaque: boolean }> = [];
  const seen = new Set<Material>();
  group.traverse((object) => {
    const raw = (object as unknown as { material?: Material | Material[] }).material;
    if (!raw) return;
    for (const material of Array.isArray(raw) ? raw : [raw]) {
      if (seen.has(material)) continue;
      seen.add(material);
      items.push({ material: material as Faded, base: material.opacity, opaque: !material.transparent });
    }
  });
  let last = -1;
  return (fade: number) => {
    if (Math.abs(fade - last) < 0.001) return;
    const crossed = last < 0 || last >= 0.999 !== fade >= 0.999;
    last = fade;
    for (const { material, base, opaque } of items) {
      if (material.uniforms?.uFade) material.uniforms.uFade.value = fade;
      else if (!material.userData.dynamic) material.opacity = base * fade;
      if (opaque && crossed) {
        material.transparent = fade < 0.999;
        material.needsUpdate = true;
      }
    }
  };
}

/** Marks a material as one the station animates itself (see createFader). */
export function dynamic<T extends Material>(material: T): T {
  material.userData.dynamic = true;
  return material;
}

/* ---------- GLSL noise (value noise + fBm) ---------- */

export const GLSL_NOISE = /* glsl */ `
  float hash13(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

/** Soft round dot for point sprites (fragment shader body). */
export const GLSL_SOFT_POINT = /* glsl */ `
  float softPoint() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    return pow(smoothstep(0.5, 0.0, d), 1.5);
  }
`;

/* ---------- Canvas textures ---------- */

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** White radial glow on transparent; tint it with a material colour. */
export function glowTexture(size = 128) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,255,255,0.6)");
  g.addColorStop(0.5, "rgba(255,255,255,0.15)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas);
}

/** Wispy cloud (domain-warped value noise, faded to the edges) for nebula sprites. */
export function nebulaTexture(seed: number, size = 192) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  const lattice = new Float32Array(64 * 64);
  let s = seed * 9301 + 49297;
  for (let i = 0; i < lattice.length; i++) {
    s = (s * 9301 + 49297) % 233280;
    lattice[i] = s / 233280;
  }
  const at = (x: number, y: number) => lattice[(y & 63) * 64 + (x & 63)];
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let fx = x - xi;
    let fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
    return a + (b - a) * fy;
  };
  const fbm = (x: number, y: number) => {
    let v = 0;
    let amp = 0.5;
    for (let o = 0; o < 5; o++) {
      v += amp * noise(x, y);
      x *= 2.01;
      y *= 2.01;
      amp *= 0.5;
    }
    return v;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 4;
      const v = (y / size) * 4;
      const warp = fbm(u + 3.1, v + 1.7);
      let n = fbm(u + warp * 2.2, v + warp * 2.2);
      const dx = x / size - 0.5;
      const dy = y / size - 0.5;
      const fade = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2);
      n = Math.max(0, n - 0.32) * 1.9 * fade * fade;
      const i = (y * size + x) * 4;
      image.data[i] = 255;
      image.data[i + 1] = 255;
      image.data[i + 2] = 255;
      image.data[i + 3] = Math.min(255, n * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return toTexture(canvas);
}

/** A two-line text label (title + optional subtitle) on a transparent canvas. */
export function labelTexture(title: string, subtitle: string, color: string, font: string) {
  const scale = 2;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const titleFont = `600 ${22 * scale}px ${font}`;
  const subFont = `400 ${16 * scale}px ${font}`;
  ctx.font = titleFont;
  const w1 = ctx.measureText(title.toUpperCase()).width;
  ctx.font = subFont;
  const w2 = subtitle ? ctx.measureText(subtitle).width : 0;
  const pad = 14 * scale;
  canvas.width = Math.ceil(Math.max(w1, w2) + pad * 2);
  canvas.height = Math.ceil((subtitle ? 64 : 40) * scale);
  ctx.font = titleFont;
  ctx.fillStyle = color;
  ctx.textBaseline = "top";
  ctx.fillText(title.toUpperCase(), pad, 8 * scale);
  if (subtitle) {
    ctx.font = subFont;
    ctx.fillStyle = "rgba(220,226,240,0.75)";
    ctx.fillText(subtitle, pad, 36 * scale);
  }
  return { texture: toTexture(canvas), aspect: canvas.width / canvas.height };
}

/* ---------- Helpers ---------- */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent smoothing toward a target. */
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Disposes every geometry and material under `group`. */
export function disposeTree(group: Group) {
  group.traverse((object) => {
    const o = object as unknown as {
      geometry?: { dispose(): void };
      material?: { dispose(): void } | Array<{ dispose(): void }>;
      isSprite?: boolean;
    };
    if (o.geometry && !o.isSprite) o.geometry.dispose();
    if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
    else o.material?.dispose();
  });
}
