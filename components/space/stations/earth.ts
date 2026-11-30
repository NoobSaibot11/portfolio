/**
 * Station 7, Contact: Earth drawn in dots (Natural Earth land via world-atlas), with a
 * glowing atmosphere, a great-circle arc from home to each linked place with a light
 * pulse running along it, and pulsing markers with labels.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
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
  TubeGeometry,
  Vector3,
  type Texture,
} from "three";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";
import { PALETTE, disposeTree, dynamic, labelTexture, makeAtmosphere, type Station, type StationContext } from "./common";

export type EarthPlace = { label: string; detail: string; lat: number; lon: number };

const RADIUS = 2.3;
const DEG = Math.PI / 180;
const ARC_LIFT = 0.3;

function toVector(lat: number, lon: number, radius: number, out = new Vector3()) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  return out.set(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
}

type Polygon = number[][][];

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

function arcPoints(a: EarthPlace, b: EarthPlace, segments = 110) {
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

const dotVertex = /* glsl */ `
  attribute float aHighlight;
  uniform float uPixelRatio;
  varying float vFacing;
  varying float vHighlight;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vFacing = normalize(normalMatrix * normalize(position)).z;
    vHighlight = aHighlight;
    gl_Position = projectionMatrix * view;
    gl_PointSize = (1.0 + aHighlight * 0.9) * uPixelRatio * 26.0 / -view.z;
  }
`;

const dotFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHighlightColor;
  uniform float uFade;
  varying float vFacing;
  varying float vHighlight;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float edge = smoothstep(0.5, 0.3, d);
    float limb = smoothstep(-0.02, 0.5, vFacing);
    vec3 color = mix(uColor, uHighlightColor * 1.15, vHighlight);
    gl_FragColor = vec4(color, edge * limb * (0.5 + 0.4 * vHighlight) * uFade);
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
  uniform float uFade;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vU;
  void main() {
    float behind = uHead - vU;
    float trail = behind >= 0.0 ? exp(-behind * 7.0) : 0.0;
    float tip = smoothstep(0.015, 0.0, abs(behind));
    vec3 color = mix(uColorA, uColorB, vU) * (1.0 + trail * 0.8 + tip * 1.2);
    gl_FragColor = vec4(color, clamp(uBase + trail * 0.75 + tip, 0.0, 1.0) * uFade);
    #include <colorspace_fragment>
  }
`;

export function createEarth(ctx: StationContext, places: { home: EarthPlace; links: EarthPlace[] }): Station {
  const group = new Group();
  group.position.copy(ctx.center);
  const globe = new Group();
  group.add(globe);
  const textures: Texture[] = [];

  /* Body + atmosphere */
  globe.add(new Mesh(new SphereGeometry(RADIUS * 0.994, 64, 48), new MeshBasicMaterial({ color: new Color("#070b18") })));
  group.add(makeAtmosphere(RADIUS * 1.22, PALETTE.accent, 0.55));

  /* Land dots */
  const all = [places.home, ...places.links];
  const dirs = all.map((p) => toVector(p.lat, p.lon, 1));
  const dots = landDots(ctx.small ? 1.6 : 1.15);
  const n = dots.length / 2;
  const positions = new Float32Array(n * 3);
  const highlight = new Float32Array(n);
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    toVector(dots[i * 2], dots[i * 2 + 1], RADIUS * 1.001, v);
    positions.set([v.x, v.y, v.z], i * 3);
    const unit = v.clone().normalize();
    let near = 0;
    for (const d of dirs) near = Math.max(near, 1 - Math.min(1, unit.angleTo(d) / (9 * DEG)));
    highlight[i] = near * near;
  }
  const dotGeometry = new BufferGeometry();
  dotGeometry.setAttribute("position", new BufferAttribute(positions, 3));
  dotGeometry.setAttribute("aHighlight", new BufferAttribute(highlight, 1));
  globe.add(
    new Points(
      dotGeometry,
      new ShaderMaterial({
        vertexShader: dotVertex,
        fragmentShader: dotFragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uPixelRatio: { value: ctx.pixelRatio },
          uColor: { value: new Color("#aebbe0") },
          uHighlightColor: { value: PALETTE.accent2.clone() },
          uFade: { value: 1 },
        },
      }),
    ),
  );

  /* Arcs */
  const arcs = places.links.map((link, i) => {
    const curve = new CatmullRomCurve3(arcPoints(places.home, link));
    const mat = new ShaderMaterial({
      vertexShader: arcVertex,
      fragmentShader: arcFragment,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uHead: { value: 0 },
        uBase: { value: ctx.reduceMotion ? 0.7 : 0.25 },
        uFade: { value: 1 },
        uColorA: { value: PALETTE.accent2.clone() },
        uColorB: { value: PALETTE.accent3.clone() },
      },
    });
    globe.add(new Mesh(new TubeGeometry(curve, 200, 0.014, 8, false), mat));
    const spark = new Sprite(
      new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent3, transparent: true, opacity: 0.7, depthWrite: false, blending: AdditiveBlending }),
    );
    spark.scale.setScalar(0.4);
    globe.add(spark);
    return { curve, mat, spark, offset: i * 0.37 };
  });

  /* Markers and labels */
  const markers = all.map((place, i) => {
    const position = toVector(place.lat, place.lon, RADIUS * 1.006);
    const color = i === 0 ? PALETTE.accent2 : PALETTE.accent3;
    const dot = new Sprite(
      new SpriteMaterial({ map: ctx.glow, color: color.clone().multiplyScalar(1.1), transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending }),
    );
    dot.scale.setScalar(0.3);
    dot.position.copy(position);
    const ringMat = dynamic(
      new MeshBasicMaterial({ color: color.clone().multiplyScalar(1.1), transparent: true, depthWrite: false, blending: AdditiveBlending }),
    );
    const ring = new Mesh(new RingGeometry(0.07, 0.085, 48), ringMat);
    ring.position.copy(position);
    ring.lookAt(position.clone().multiplyScalar(2));
    const tex = labelTexture(place.label, place.detail, i === 0 ? "#cdbcff" : "#9ff5e6", ctx.font);
    textures.push(tex.texture);
    const label = new Sprite(dynamic(new SpriteMaterial({ map: tex.texture, transparent: true, depthTest: false })));
    label.scale.set(0.44 * tex.aspect, 0.44, 1);
    label.center.set(-0.12, 0.5); // anchor on the left, so the label sits to the right of its marker
    label.renderOrder = 10;
    globe.add(dot, ring, label);
    return { position, ring, ringMat, label, phase: i * 0.5 };
  });

  // Face the midpoint of the places, tilted toward its latitude
  const focus = dirs.reduce((sum, d) => sum.add(d), new Vector3()).normalize();
  const focusLat = 90 - Math.acos(focus.y) / DEG;
  const focusLon = Math.atan2(-focus.z, focus.x) / DEG;
  const baseY = -Math.PI / 2 - focusLon * DEG;
  const baseX = Math.min(Math.max(focusLat * DEG * 0.78, -1.1), 1.1);

  const world = new Vector3();
  const toCamera = new Vector3();

  return {
    group,
    update(time, _dt, _near, fade) {
      const sway = ctx.reduceMotion ? 0 : Math.sin(time * 0.22) * 0.38;
      globe.rotation.set(baseX, baseY + sway, 0);
      for (const arc of arcs) {
        const head = ctx.reduceMotion ? 2 : ((time * 0.3 + arc.offset) % 1.3) - 0.1;
        arc.mat.uniforms.uHead.value = head;
        arc.curve.getPointAt(Math.min(Math.max(head, 0), 1), arc.spark.position);
        arc.spark.visible = head > 0 && head < 1;
      }
      for (const m of markers) {
        const t = ctx.reduceMotion ? 0.4 : (time * 0.6 + m.phase) % 1;
        m.ring.scale.setScalar(1 + t * 2.6);
        m.ringMat.opacity = (1 - t) * 0.8 * fade;
        // Labels sit beside their marker, hidden when it turns away
        m.label.position.copy(m.position).multiplyScalar(1.04);
        m.label.getWorldPosition(world);
        const facing = toCamera.copy(ctx.camera.position).sub(world).normalize().dot(world.sub(group.position).normalize());
        m.label.material.opacity = Math.min(1, Math.max(0, (facing - 0.05) * 5)) * fade;
      }
    },
    dispose() {
      disposeTree(group);
      textures.forEach((t) => t.dispose());
    },
  };
}
