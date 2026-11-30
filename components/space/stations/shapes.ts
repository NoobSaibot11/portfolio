/**
 * Procedural point clouds for the Toolkit constellation: a server rack, database
 * cylinders, a neural sphere, the `</>` glyph and an infinity loop. Each returns
 * `count` xyz positions that fit in a radius of about 2.2.
 */

export type MorphShape = "server" | "database" | "neural" | "code" | "loop";

export type Rand = () => number;

/** Small seeded random generator so shapes look the same on every visit. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const gauss = (rand: Rand) => {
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
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return neuralShape(count, rand);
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
  if (filled.length === 0) return neuralShape(count, rand);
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
    let tx = q[0] - p[0];
    let ty = q[1] - p[1];
    let tz = q[2] - p[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    // Two directions perpendicular to the curve
    let nx = -ty;
    let ny = tx;
    const nz = 0;
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;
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

export function makeShape(shape: MorphShape, count: number, seed: number, font: string) {
  const rand = seeded(seed);
  switch (shape) {
    case "server":
      return serverShape(count, rand);
    case "database":
      return databaseShape(count, rand);
    case "neural":
      return neuralShape(count, rand);
    case "code":
      return codeShape(count, rand, font);
    default:
      return loopShape(count, rand);
  }
}

/** Shuffles points so neighbours in one shape land far apart in the next: better dissolves. */
export function shuffle(points: Float32Array, rand: Rand) {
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
