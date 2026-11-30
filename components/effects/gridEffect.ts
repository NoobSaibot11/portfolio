/**
 * Interactive background grid, drawn on a 2D canvas.
 *
 * - Near the cursor the lines bend in like a gravity well and light up, with glowing dots
 *   at the intersections.
 * - The squares the cursor crosses light up and fade out, leaving a trail.
 * - A click sends a ripple through the grid that lights squares as it passes.
 *
 * It only animates while something is moving, so a still page costs nothing. With reduced
 * motion there is no bending, trail or ripple: the square under the cursor is simply lit.
 */

export type GridOptions = {
  /** Square size in CSS px. */
  cell: number;
  /** Where the faint resting grid is strongest, as fractions of width and height. */
  focus: [number, number];
};

type RGB = [number, number, number];

const STEP = 8; // px between samples along a bent line
const LENS_RADIUS = 220; // px, reach of the cursor's pull
const LENS_PULL = 22; // px, strongest bend
const TRAIL_DECAY = 2.3; // how fast lit squares fade (per second, exponential)
const RIPPLE_SPEED = 640; // px per second
const RIPPLE_WIDTH = 36; // px
const RIPPLE_PUSH = 10; // px outward push at the wave front
const RIPPLE_LIFE = 1.5; // seconds

function parseHex(value: string, fallback: RGB): RGB {
  const hex = value.trim().replace("#", "");
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [parseInt(hex[0] + hex[0], 16), parseInt(hex[1] + hex[1], 16), parseInt(hex[2] + hex[2], 16)];
  }
  return fallback;
}

const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;

function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const bg = parseHex(css.getPropertyValue("--bg"), [251, 250, 247]);
  const dark = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255 < 0.5;
  return {
    dark,
    line: (dark ? [255, 255, 255] : [28, 30, 48]) as RGB,
    accent: parseHex(css.getPropertyValue("--accent"), [47, 91, 211]),
    accent2: parseHex(css.getPropertyValue("--accent-2"), [124, 77, 255]),
    accent3: parseHex(css.getPropertyValue("--accent-3"), [8, 145, 178]),
  };
}

/** Starts the effect on `canvas` (sized to its parent) and returns a cleanup function. */
export function createInteractiveGrid(canvas: HTMLCanvasElement, { cell, focus }: GridOptions): () => void {
  const ctx = canvas.getContext("2d");
  const container = canvas.parentElement;
  if (!ctx || !container) return () => {};
  // Pointer events come from the nearest [data-grid-host] (the canvas itself ignores the mouse).
  const host = container.closest<HTMLElement>("[data-grid-host]") ?? container;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 1;
  let height = 1;
  let firstX = 0;
  let firstY = 0;
  let cols = 0;
  let rows = 0;
  let energy = new Float32Array(0);
  const ripples: Array<{ x: number; y: number; age: number }> = [];
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false, lastX: NaN, lastY: NaN };
  let lens = 0; // 0..1, eases in when the cursor enters
  let palette = readPalette();
  let baseStroke: CanvasGradient | string = "transparent";
  let cellFill: CanvasGradient | string = "transparent";
  const p = { x: 0, y: 0 };

  /* ---------- Geometry ---------- */

  /** Bent position of a grid point: pulled toward the cursor, pushed out by ripples. */
  function displace(x: number, y: number) {
    let dx = 0;
    let dy = 0;
    if (lens > 0.001) {
      const ux = x - pointer.sx;
      const uy = y - pointer.sy;
      const d = Math.hypot(ux, uy);
      if (d > 0.01 && d < LENS_RADIUS) {
        const u = d / LENS_RADIUS;
        const pull = LENS_PULL * lens * 6.75 * u * (1 - u) * (1 - u); // peaks at a third of the radius
        dx -= (ux / d) * pull;
        dy -= (uy / d) * pull;
      }
    }
    for (const r of ripples) {
      const ux = x - r.x;
      const uy = y - r.y;
      const d = Math.hypot(ux, uy);
      if (d < 0.01) continue;
      const band = (d - r.age * RIPPLE_SPEED) / RIPPLE_WIDTH;
      if (band < -3 || band > 3) continue;
      const push = RIPPLE_PUSH * Math.exp(-band * band) * (1 - r.age / RIPPLE_LIFE);
      dx += (ux / d) * push;
      dy += (uy / d) * push;
    }
    p.x = x + dx;
    p.y = y + dy;
  }

  /** Adds a (possibly bent) segment from a to b to the current path. */
  function segment(ax: number, ay: number, bx: number, by: number, bent: boolean, move: boolean) {
    if (!bent) {
      if (move) ctx!.moveTo(ax, ay);
      ctx!.lineTo(bx, by);
      return;
    }
    const length = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(length / STEP));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      displace(ax + (bx - ax) * t, ay + (by - ay) * t);
      if (s === 0 && move) ctx!.moveTo(p.x, p.y);
      else if (s > 0) ctx!.lineTo(p.x, p.y);
    }
  }

  /** Path of all grid lines crossing the given box. */
  function traceLines(minX: number, maxX: number, minY: number, maxY: number, bent: boolean) {
    ctx!.beginPath();
    const top = Math.max(minY, 0);
    const bottom = Math.min(maxY, height);
    const left = Math.max(minX, 0);
    const right = Math.min(maxX, width);
    for (let c = 0; c <= cols; c++) {
      const x = firstX + c * cell;
      if (x >= minX && x <= maxX) segment(x, top, x, bottom, bent, true);
    }
    for (let r = 0; r <= rows; r++) {
      const y = firstY + r * cell;
      if (y >= minY && y <= maxY) segment(left, y, right, y, bent, true);
    }
  }

  /* ---------- Drawing ---------- */

  function rebuildGradients() {
    const fx = width * focus[0];
    const fy = height * focus[1];
    const base = ctx!.createRadialGradient(fx, fy, 0, fx, fy, Math.max(width, height) * 0.9);
    base.addColorStop(0, rgba(palette.line, palette.dark ? 0.085 : 0.09));
    base.addColorStop(0.55, rgba(palette.line, palette.dark ? 0.045 : 0.05));
    base.addColorStop(1, rgba(palette.line, 0.012));
    baseStroke = base;

    const fill = ctx!.createLinearGradient(0, 0, width, height);
    fill.addColorStop(0, rgba(palette.accent, 1));
    fill.addColorStop(0.55, rgba(palette.accent2, 1));
    fill.addColorStop(1, rgba(palette.accent3, 1));
    cellFill = fill;
  }

  function drawCells() {
    // Lighter in the light theme so text over the grid stays easy to read
    const fillAlpha = palette.dark ? 0.3 : 0.12;
    const edgeAlpha = palette.dark ? 0.85 : 0.5;
    const bent = lens > 0.001 || ripples.length > 0;
    ctx!.fillStyle = cellFill;
    ctx!.strokeStyle = cellFill;
    ctx!.lineWidth = 1.2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const e = energy[r * cols + c];
        if (e < 0.004) continue;
        const x0 = firstX + c * cell;
        const y0 = firstY + r * cell;
        const x1 = x0 + cell;
        const y1 = y0 + cell;
        ctx!.beginPath();
        segment(x0, y0, x1, y0, bent, true);
        segment(x1, y0, x1, y1, bent, false);
        segment(x1, y1, x0, y1, bent, false);
        segment(x0, y1, x0, y0, bent, false);
        ctx!.closePath();
        ctx!.globalAlpha = e * e * fillAlpha + e * fillAlpha * 0.4;
        ctx!.fill();
        ctx!.globalAlpha = e * edgeAlpha;
        ctx!.stroke();
      }
    }
    ctx!.globalAlpha = 1;
  }

  function drawRipples() {
    for (const r of ripples) {
      const fade = 1 - r.age / RIPPLE_LIFE;
      ctx!.beginPath();
      ctx!.arc(r.x, r.y, r.age * RIPPLE_SPEED, 0, Math.PI * 2);
      ctx!.strokeStyle = rgba(palette.accent2, (palette.dark ? 0.35 : 0.25) * fade);
      ctx!.lineWidth = 1.5;
      ctx!.stroke();
    }
  }

  function drawLens() {
    if (lens <= 0.001) return;
    const { sx, sy } = pointer;
    const R = LENS_RADIUS;

    // Soft light under the cursor
    const light = ctx!.createRadialGradient(sx, sy, 0, sx, sy, R);
    light.addColorStop(0, rgba(palette.accent, (palette.dark ? 0.16 : 0.08) * lens));
    light.addColorStop(1, rgba(palette.accent, 0));
    ctx!.fillStyle = light;
    ctx!.fillRect(sx - R, sy - R, R * 2, R * 2);

    // Bright, bent lines that fade out with distance from the cursor
    const glow = ctx!.createRadialGradient(sx, sy, 0, sx, sy, R);
    glow.addColorStop(0, rgba(palette.accent, (palette.dark ? 0.95 : 0.8) * lens));
    glow.addColorStop(0.45, rgba(palette.accent2, (palette.dark ? 0.45 : 0.35) * lens));
    glow.addColorStop(1, rgba(palette.accent2, 0));
    ctx!.strokeStyle = glow;
    ctx!.lineWidth = 1.3;
    traceLines(sx - R - cell, sx + R + cell, sy - R - cell, sy + R + cell, true);
    ctx!.stroke();

    // Glowing dots where the lines cross
    ctx!.fillStyle = glow;
    ctx!.beginPath();
    for (let c = 0; c <= cols; c++) {
      const x = firstX + c * cell;
      if (Math.abs(x - sx) > R) continue;
      for (let r = 0; r <= rows; r++) {
        const y = firstY + r * cell;
        const d = Math.hypot(x - sx, y - sy);
        if (d >= R) continue;
        const size = 0.8 + 2.4 * Math.pow(1 - d / R, 1.6) * lens;
        displace(x, y);
        ctx!.moveTo(p.x + size, p.y);
        ctx!.arc(p.x, p.y, size, 0, Math.PI * 2);
      }
    }
    ctx!.fill();
  }

  function draw() {
    ctx!.clearRect(0, 0, width, height);
    ctx!.lineWidth = 1;
    ctx!.strokeStyle = baseStroke;
    traceLines(-cell, width + cell, -cell, height + cell, lens > 0.001 || ripples.length > 0);
    ctx!.stroke();
    drawCells();
    drawRipples();
    drawLens();
  }

  /* ---------- State ---------- */

  function lightAt(x: number, y: number, value: number) {
    const c = Math.floor((x - firstX) / cell);
    const r = Math.floor((y - firstY) / cell);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const i = r * cols + c;
    if (energy[i] < value) energy[i] = value;
  }

  /** Lights every square along the cursor's path since the last event, so fast moves leave no gaps. */
  function lightPath(x0: number, y0: number, x1: number, y1: number) {
    if (reduceMotion) {
      energy.fill(0);
      lightAt(x1, y1, 1);
      return;
    }
    if (Number.isFinite(x0) && Number.isFinite(y0)) {
      const steps = Math.min(48, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (cell * 0.4)));
      for (let s = 1; s < steps; s++) lightAt(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps, 0.85);
    }
    lightAt(x1, y1, 1);
  }

  /** Advances the animation; returns whether anything is still moving. */
  function step(dt: number) {
    const follow = 1 - Math.exp(-dt * 16);
    pointer.sx += (pointer.x - pointer.sx) * follow;
    pointer.sy += (pointer.y - pointer.sy) * follow;
    const target = pointer.inside ? 1 : 0;
    lens += (target - lens) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - lens) < 0.002) lens = target;

    const decay = Math.exp(-dt * TRAIL_DECAY);
    let lit = false;
    for (let i = 0; i < energy.length; i++) {
      if (energy[i] === 0) continue;
      energy[i] *= decay;
      if (energy[i] < 0.004) energy[i] = 0;
      else lit = true;
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const ripple = ripples[i];
      ripple.age += dt;
      if (ripple.age >= RIPPLE_LIFE) {
        ripples.splice(i, 1);
        continue;
      }
      // Light the squares the wave front is passing over
      const radius = ripple.age * RIPPLE_SPEED;
      const strength = 0.95 * (1 - ripple.age / RIPPLE_LIFE);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = firstX + (c + 0.5) * cell;
          const cy = firstY + (r + 0.5) * cell;
          if (Math.abs(Math.hypot(cx - ripple.x, cy - ripple.y) - radius) < cell * 0.55) {
            const k = r * cols + c;
            if (energy[k] < strength) energy[k] = strength;
          }
        }
      }
    }

    const settling =
      Math.abs(pointer.x - pointer.sx) > 0.1 || Math.abs(pointer.y - pointer.sy) > 0.1 || lens !== target;
    return lit || ripples.length > 0 || settling;
  }

  /* ---------- Loop ---------- */

  let raf = 0;
  let running = false;
  let lastTime = 0;
  let inView = true;

  function frame(now: number) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const busy = step(dt);
    draw();
    if (busy && inView) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function kick() {
    if (reduceMotion) {
      draw();
      return;
    }
    if (running || !inView) return;
    running = true;
    lastTime = performance.now();
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Events ---------- */

  function toLocal(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onMove(e: PointerEvent) {
    if (e.pointerType === "touch") return;
    const { x, y } = toLocal(e);
    if (!pointer.inside) {
      pointer.sx = x;
      pointer.sy = y;
    }
    pointer.inside = !reduceMotion;
    pointer.x = x;
    pointer.y = y;
    lightPath(pointer.lastX, pointer.lastY, x, y);
    pointer.lastX = x;
    pointer.lastY = y;
    kick();
  }

  function onLeave() {
    pointer.inside = false;
    pointer.lastX = NaN;
    pointer.lastY = NaN;
    if (reduceMotion) energy.fill(0);
    kick();
  }

  function onDown(e: PointerEvent) {
    if (reduceMotion) return;
    // No ripple when clicking controls, or when dragging a 3D scene marked data-grid-ignore
    if (e.target instanceof Element && e.target.closest("a, button, input, textarea, select, video, [data-grid-ignore]")) {
      return;
    }
    const { x, y } = toLocal(e);
    ripples.push({ x, y, age: 0 });
    if (ripples.length > 4) ripples.shift();
    kick();
  }

  function resize() {
    const rect = container!.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    // A vertical line runs through the middle; +0.5 keeps 1px lines crisp.
    firstX = ((width / 2) % cell) - cell + 0.5;
    firstY = 0.5;
    cols = Math.ceil((width - firstX) / cell);
    rows = Math.ceil((height - firstY) / cell);
    energy = new Float32Array(cols * rows);
    rebuildGradients();
    draw();
  }

  function onThemeChange() {
    palette = readPalette();
    rebuildGradients();
    draw();
  }

  host.addEventListener("pointermove", onMove, { passive: true });
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointerdown", onDown);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
  });
  visibility.observe(host);
  const themeObserver = new MutationObserver(onThemeChange);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  darkQuery.addEventListener("change", onThemeChange);

  resize();

  return () => {
    cancelAnimationFrame(raf);
    host.removeEventListener("pointermove", onMove);
    host.removeEventListener("pointerleave", onLeave);
    host.removeEventListener("pointerdown", onDown);
    resizeObserver.disconnect();
    visibility.disconnect();
    themeObserver.disconnect();
    darkQuery.removeEventListener("change", onThemeChange);
  };
}
