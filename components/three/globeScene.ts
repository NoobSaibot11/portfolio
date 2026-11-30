/**
 * Dotted globe for the Contact section.
 *
 * Land is drawn as ~7,000 dots (from Natural Earth data via world-atlas), wrapped in a soft
 * atmosphere glow. An arc follows the great circle from home to each linked place, with a
 * light pulse travelling along it, and pulsing rings mark the places. The globe sways
 * gently, can be dragged to spin with inertia, and re-colours itself with the site theme.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PerspectiveCamera,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";

export type GlobeScenePlace = { label: string; detail: string; lat: number; lon: number };

export type GlobeSceneOptions = {
  home: GlobeScenePlace;
  links: GlobeScenePlace[];
  classNames: { labels: string; label: string; name: string; detail: string; home: string; visible: string };
};

const RADIUS = 1.3;
const DEG = Math.PI / 180;
const ARC_LIFT = 0.32; // how high arcs rise, as a share of the radius
const FOV = 30;

/* ---------- Geography ---------- */

/** Latitude/longitude to a point on (or above) the sphere. */
function toVector(lat: number, lon: number, radius: number, out = new Vector3()) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  return out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

type Ring = number[][];
type Polygon = Ring[];

function landPolygons(): Polygon[] {
  const topology = landTopology as unknown as Parameters<typeof feature>[0];
  const land = feature(topology, "land") as unknown as {
    features?: Array<{ geometry: { type: string; coordinates: unknown } }>;
    geometry?: { type: string; coordinates: unknown };
  };
  const geometries = land.features ? land.features.map((f) => f.geometry) : land.geometry ? [land.geometry] : [];
  const polygons: Polygon[] = [];
  for (const g of geometries) {
    if (g.type === "Polygon") polygons.push(g.coordinates as Polygon);
    else if (g.type === "MultiPolygon") polygons.push(...(g.coordinates as Polygon[]));
  }
  return polygons;
}

/** Evenly spaced [lat, lon] pairs that fall on land. */
function landDots(spacing: number): number[] {
  const W = 1440;
  const H = 720;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.fillStyle = "#000";
  for (const polygon of landPolygons()) {
    ctx.beginPath();
    for (const ring of polygon) {
      ring.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * W;
        const y = ((90 - lat) / 180) * H;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
    ctx.fill("evenodd");
  }
  const pixels = ctx.getImageData(0, 0, W, H).data;
  const dots: number[] = [];
  for (let lat = -58; lat <= 82; lat += spacing) {
    const across = Math.max(1, Math.round((360 / spacing) * Math.cos(lat * DEG)));
    for (let k = 0; k < across; k++) {
      const lon = -180 + ((k + 0.5) / across) * 360;
      const x = Math.min(W - 1, Math.floor(((lon + 180) / 360) * W));
      const y = Math.min(H - 1, Math.floor(((90 - lat) / 180) * H));
      if (pixels[(y * W + x) * 4 + 3] > 0) dots.push(lat, lon);
    }
  }
  return dots;
}

/** Points along the great circle from a to b, lifted into an arc. */
function arcPoints(a: GlobeScenePlace, b: GlobeScenePlace, segments = 96) {
  const from = toVector(a.lat, a.lon, 1);
  const to = toVector(b.lat, b.lon, 1);
  const omega = Math.acos(Math.min(1, Math.max(-1, from.dot(to))));
  const lift = ARC_LIFT * Math.min(1, omega / 1.6);
  const points: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const dir =
      omega < 1e-4
        ? from.clone()
        : from
            .clone()
            .multiplyScalar(Math.sin((1 - t) * omega) / Math.sin(omega))
            .add(to.clone().multiplyScalar(Math.sin(t * omega) / Math.sin(omega)));
    points.push(dir.normalize().multiplyScalar(RADIUS * (1.004 + lift * Math.sin(Math.PI * t))));
  }
  return points;
}

/* ---------- Shaders ---------- */

const dotVertex = /* glsl */ `
  attribute float aHighlight;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vFacing;
  varying float vHighlight;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vFacing = normalize(normalMatrix * normalize(position)).z;
    vHighlight = aHighlight;
    gl_Position = projectionMatrix * view;
    gl_PointSize = uSize * (1.0 + aHighlight * 0.9) * uPixelRatio / -view.z;
  }
`;

const dotFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHighlightColor;
  uniform float uOpacity;
  varying float vFacing;
  varying float vHighlight;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float edge = smoothstep(0.5, 0.32, d);
    float limb = smoothstep(-0.02, 0.5, vFacing);
    vec3 color = mix(uColor, uHighlightColor, vHighlight);
    gl_FragColor = vec4(color, edge * limb * uOpacity * (0.6 + 0.4 * vHighlight));
    #include <colorspace_fragment>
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

// Drawn on the inside of a slightly larger sphere: brightest at the planet's edge,
// fading to nothing at the outer rim.
const atmosphereFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vToCamera;
  void main() {
    float edge = clamp(-dot(normalize(vNormal), normalize(vToCamera)) * 1.7, 0.0, 1.0);
    gl_FragColor = vec4(uColor, pow(edge, 3.0) * uStrength);
    #include <colorspace_fragment>
  }
`;

const arcVertex = /* glsl */ `
  varying float vU;
  void main() {
    vU = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const arcFragment = /* glsl */ `
  uniform float uHead;
  uniform float uBase;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vU;
  void main() {
    float behind = uHead - vU;
    float trail = behind >= 0.0 ? exp(-behind * 7.0) : 0.0;
    float tip = smoothstep(0.015, 0.0, abs(behind));
    vec3 color = mix(uColorA, uColorB, vU) + tip * 0.35;
    gl_FragColor = vec4(color, clamp(uBase + trail * 0.85 + tip, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

/* ---------- Scene ---------- */

function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => new Color(css.getPropertyValue(name).trim() || fallback);
  const hsl = { h: 0, s: 0, l: 0 };
  color("--bg", "#fbfaf7").getHSL(hsl, SRGBColorSpace);
  const dark = hsl.l < 0.5;
  const text = color("--text", "#1a1a1a");
  const accent = color("--accent", "#2f5bd3");
  return {
    dark,
    accent,
    accent2: color("--accent-2", "#7c4dff"),
    accent3: color("--accent-3", "#0891b2"),
    dots: dark ? new Color("#c9d2f0") : text.clone().lerp(accent, 0.35),
    body: dark ? new Color("#11131a") : color("--surface", "#ffffff").lerp(accent, 0.04),
  };
}

function glowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createGlobeScene(container: HTMLElement, options: GlobeSceneOptions): () => void {
  const cls = options.classNames;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return () => {};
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
  const globe = new Group();
  scene.add(globe);

  /* Body and atmosphere */
  const bodyMat = new MeshBasicMaterial();
  globe.add(new Mesh(new SphereGeometry(RADIUS * 0.994, 64, 48), bodyMat));
  const atmosphereMat = new ShaderMaterial({
    vertexShader: atmosphereVertex,
    fragmentShader: atmosphereFragment,
    side: BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new Color() }, uStrength: { value: 1 } },
  });
  scene.add(new Mesh(new SphereGeometry(RADIUS * 1.24, 64, 48), atmosphereMat)); // not rotated with the globe

  /* Land dots, brighter near the marked places */
  const places = [options.home, ...options.links];
  const placeDirs = places.map((p) => toVector(p.lat, p.lon, 1));
  const dots = landDots(1.15);
  const dotCount = dots.length / 2;
  const dotPositions = new Float32Array(dotCount * 3);
  const highlight = new Float32Array(dotCount);
  const v = new Vector3();
  for (let i = 0; i < dotCount; i++) {
    toVector(dots[i * 2], dots[i * 2 + 1], RADIUS * 1.001, v);
    dotPositions.set([v.x, v.y, v.z], i * 3);
    const unit = v.clone().normalize();
    let near = 0;
    for (const dir of placeDirs) near = Math.max(near, 1 - Math.min(1, unit.angleTo(dir) / (9 * DEG)));
    highlight[i] = near * near;
  }
  const dotGeometry = new BufferGeometry();
  dotGeometry.setAttribute("position", new BufferAttribute(dotPositions, 3));
  dotGeometry.setAttribute("aHighlight", new BufferAttribute(highlight, 1));
  const dotMat = new ShaderMaterial({
    vertexShader: dotVertex,
    fragmentShader: dotFragment,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSize: { value: 15 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uColor: { value: new Color() },
      uHighlightColor: { value: new Color() },
      uOpacity: { value: 1 },
    },
  });
  globe.add(new Points(dotGeometry, dotMat));

  /* Arcs with a travelling pulse */
  const glow = glowTexture();
  const arcs = options.links.map((link, i) => {
    const curve = new CatmullRomCurve3(arcPoints(options.home, link));
    const mat = new ShaderMaterial({
      vertexShader: arcVertex,
      fragmentShader: arcFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uHead: { value: 0 },
        uBase: { value: reduceMotion ? 0.75 : 0.32 },
        uColorA: { value: new Color() },
        uColorB: { value: new Color() },
      },
    });
    const tube = new Mesh(new TubeGeometry(curve, 180, 0.012, 8, false), mat);
    const spark = new Sprite(new SpriteMaterial({ map: glow, transparent: true, depthWrite: false }));
    spark.scale.setScalar(0.22);
    spark.visible = !reduceMotion;
    globe.add(tube, spark);
    return { curve, mat, spark, offset: i * 0.37 };
  });

  /* Markers: a bright dot and a ring that keeps pulsing outward */
  const markers = places.map((place, i) => {
    const position = toVector(place.lat, place.lon, RADIUS * 1.006);
    const dot = new Sprite(new SpriteMaterial({ map: glow, transparent: true, depthWrite: false }));
    dot.scale.setScalar(i === 0 ? 0.2 : 0.16);
    dot.position.copy(position);
    const ringMat = new MeshBasicMaterial({ transparent: true, depthWrite: false });
    const ring = new Mesh(new RingGeometry(0.045, 0.055, 48), ringMat);
    ring.position.copy(position);
    ring.lookAt(position.clone().multiplyScalar(2));
    globe.add(dot, ring);

    const label = document.createElement("div");
    label.className = `${cls.label} ${i === 0 ? cls.home : ""}`;
    const name = document.createElement("span");
    name.className = cls.name;
    name.textContent = place.label;
    const detail = document.createElement("span");
    detail.className = cls.detail;
    detail.textContent = place.detail;
    label.append(name, detail);
    labelLayer.appendChild(label);
    return { position, dot, ring, ringMat, label, phase: i * 0.5 };
  });

  /* ---------- Theme ---------- */

  let dirty = true;
  function applyPalette() {
    const p = readPalette();
    bodyMat.color.copy(p.body);
    atmosphereMat.uniforms.uColor.value.copy(p.accent);
    atmosphereMat.uniforms.uStrength.value = p.dark ? 0.85 : 0.5;
    atmosphereMat.blending = p.dark ? AdditiveBlending : NormalBlending;
    dotMat.uniforms.uColor.value.copy(p.dots);
    dotMat.uniforms.uHighlightColor.value.copy(p.accent2);
    dotMat.uniforms.uOpacity.value = p.dark ? 0.85 : 0.75;
    for (const arc of arcs) {
      arc.mat.uniforms.uColorA.value.copy(p.accent);
      arc.mat.uniforms.uColorB.value.copy(p.accent3);
      (arc.spark.material as SpriteMaterial).color.copy(p.accent3);
      arc.spark.material.blending = p.dark ? AdditiveBlending : NormalBlending;
    }
    markers.forEach((m, i) => {
      (m.dot.material as SpriteMaterial).color.copy(i === 0 ? p.accent2 : p.accent3);
      m.dot.material.blending = p.dark ? AdditiveBlending : NormalBlending;
      m.ringMat.color.copy(i === 0 ? p.accent2 : p.accent3);
    });
    dirty = true;
  }

  /* ---------- Orientation and input ---------- */

  // Face the middle of home and the first link, so both (and the arc) are on screen.
  const focus = placeDirs.reduce((sum, d) => sum.add(d), new Vector3()).normalize();
  const focusLat = 90 - Math.acos(focus.y) / DEG;
  const focusLon = Math.atan2(-focus.z, focus.x) / DEG;
  const baseY = -Math.PI / 2 - focusLon * DEG;
  // Tilt most of the way toward that latitude (for far-apart places it's near a pole).
  const baseX = Math.min(Math.max(focusLat * DEG * 0.78, -1.1), 1.1);

  let spinY = 0; // from dragging, kept
  let spinX = 0; // from dragging, springs back
  let velocity = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function onDown(e: PointerEvent) {
    if (e.button !== 0) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    velocity = 0;
    container.dataset.dragging = "true";
    container.setPointerCapture(e.pointerId);
  }
  function onMove(e: PointerEvent) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    spinY += dx * 0.006;
    spinX = Math.min(Math.max(spinX + dy * 0.004, -0.5), 0.5);
    velocity = dx * 0.006;
    dirty = true;
  }
  function onUp(e: PointerEvent) {
    dragging = false;
    delete container.dataset.dragging;
    if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId);
  }
  container.addEventListener("pointerdown", onDown);
  container.addEventListener("pointermove", onMove);
  container.addEventListener("pointerup", onUp);
  container.addEventListener("pointercancel", onUp);

  /* ---------- Size and visibility ---------- */

  let width = 1;
  let height = 1;
  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const half = Math.tan((FOV * DEG) / 2);
    const reach = RADIUS * (1 + ARC_LIFT) + 0.12;
    camera.position.set(0, 0, Math.max(reach / half, reach / (half * camera.aspect)));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  let inView = false;
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    dirty = true;
  });
  visibility.observe(container);

  const themeObserver = new MutationObserver(applyPalette);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  darkQuery.addEventListener("change", applyPalette);

  /* ---------- Loop ---------- */

  const world = new Vector3();
  const toCamera = new Vector3();
  function placeLabels() {
    for (const m of markers) {
      m.dot.getWorldPosition(world);
      const facing = toCamera.copy(camera.position).sub(world).normalize().dot(world.clone().normalize());
      const visible = facing > 0.06;
      m.label.classList.toggle(cls.visible, visible);
      if (!visible) continue;
      world.project(camera);
      const px = (world.x * 0.5 + 0.5) * width;
      const y = (-world.y * 0.5 + 0.5) * height;
      // Sit to the right of the marker, or to the left if that would run off the edge
      const w = m.label.offsetWidth;
      const x = px + 12 + w > width - 4 ? Math.max(4, px - 12 - w) : px + 12;
      m.label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-50%)`;
    }
  }

  let raf = 0;
  let last = performance.now();
  let time = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!inView || document.hidden) return;
    if (reduceMotion && !dirty) return;
    time += dt;

    if (!dragging && !reduceMotion) {
      spinY += velocity;
      velocity *= Math.exp(-dt * 3);
      spinX *= Math.exp(-dt * 1.5);
    }
    const sway = reduceMotion ? 0 : Math.sin(time * 0.22) * 0.38;
    globe.rotation.set(baseX + spinX, baseY + spinY + sway, 0);

    for (const arc of arcs) {
      // The pulse runs a little past both ends so there's a pause between trips
      const head = ((time * 0.3 + arc.offset) % 1.3) - 0.1;
      arc.mat.uniforms.uHead.value = head;
      const clamped = Math.min(Math.max(head, 0), 1);
      arc.curve.getPointAt(clamped, arc.spark.position);
      arc.spark.visible = !reduceMotion && head > 0 && head < 1;
    }
    for (const m of markers) {
      const t = reduceMotion ? 0.4 : ((time * 0.6 + m.phase) % 1);
      m.ring.scale.setScalar(1 + t * 2.6);
      m.ringMat.opacity = (1 - t) * 0.9;
    }

    renderer.render(scene, camera);
    placeLabels();
    dirty = false;
  }

  applyPalette();
  resize();
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    container.removeEventListener("pointerdown", onDown);
    container.removeEventListener("pointermove", onMove);
    container.removeEventListener("pointerup", onUp);
    container.removeEventListener("pointercancel", onUp);
    resizeObserver.disconnect();
    visibility.disconnect();
    themeObserver.disconnect();
    darkQuery.removeEventListener("change", applyPalette);
    scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        object.geometry.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach((m) => m.dispose());
      } else if (object instanceof Sprite) {
        object.material.dispose();
      }
    });
    glow.dispose();
    renderer.dispose();
    canvas.remove();
    labelLayer.remove();
  };
}
