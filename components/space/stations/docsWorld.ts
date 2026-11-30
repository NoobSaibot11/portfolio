/**
 * Station 3, Docs Assistant: a banded planet ringed by orbiting document pages.
 * Every so often a page lights up and a citation beam shoots from it into the
 * planet, the way an answer cites the section it came from.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import {
  GLSL_NOISE,
  PALETTE,
  SPHERE_VERTEX,
  disposeTree,
  dynamic,
  makeAtmosphere,
  seeded,
  type Station,
  type StationContext,
} from "./common";

const RADIUS = 1.8;

const planetFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform float uFade;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;
  ${GLSL_NOISE}
  void main() {
    vec3 n = normalize(vPos);
    float warp = fbm3(n * 2.2 + vec3(uTime * 0.03, 0.0, 0.0));
    float bands = sin(n.y * 13.0 + warp * 5.5);
    vec3 c = mix(uA, uB, smoothstep(-0.7, 0.7, bands));
    c = mix(c, uC, smoothstep(0.58, 0.9, warp) * 0.6);
    float light = max(dot(vNormal, normalize(vec3(0.55, 0.45, 0.7))), 0.0) * 0.75 + 0.12;
    float rim = pow(1.0 - max(dot(vNormal, vView), 0.0), 3.0);
    gl_FragColor = vec4(c * light + uC * rim * 0.55, uFade);
    #include <colorspace_fragment>
  }
`;

/** A tiny document: frame, title bar and lines of "text". */
function pageTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(4, 4, 88, 120, 10);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(14, 16, 50, 8);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let y = 36; y < 112; y += 12) ctx.fillRect(14, y, 40 + ((y * 7) % 28), 4);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

type Beam = { line: Line; positions: Float32Array; page: number; t: number; active: boolean };

export function createDocsWorld(ctx: StationContext): Station {
  const group = new Group();
  group.position.copy(ctx.center);
  const rand = seeded(404);
  const motion = ctx.reduceMotion ? 0 : 1;

  /* Planet + atmosphere */
  const planetMat = new ShaderMaterial({
    vertexShader: SPHERE_VERTEX,
    fragmentShader: planetFragment,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uA: { value: new Color("#0e1530") },
      uB: { value: PALETTE.accent.clone().multiplyScalar(0.6) },
      uC: { value: PALETTE.accent3.clone().multiplyScalar(0.8) },
    },
  });
  group.add(new Mesh(new SphereGeometry(RADIUS, 96, 64), planetMat));
  group.add(makeAtmosphere(RADIUS * 1.2, PALETTE.accent3, 0.4));

  /* Ring of pages */
  const ringGroup = new Group();
  ringGroup.rotation.set(0.42, 0, -0.22);
  group.add(ringGroup);
  const pageTex = pageTexture();
  const count = ctx.small ? 70 : 140;
  const pages = new InstancedMesh(
    new PlaneGeometry(0.3, 0.4),
    new MeshBasicMaterial({ map: pageTex, transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }),
    count,
  );
  ringGroup.add(pages);
  const specs = Array.from({ length: count }, () => ({
    r: 2.7 + rand() * 1.3,
    a: rand() * Math.PI * 2,
    y: (rand() - 0.5) * 0.35,
    spin: (rand() - 0.5) * 1.2,
    lit: 0,
  }));
  const dim = new Color("#8fb3ff").multiplyScalar(0.38);
  const bright = PALETTE.accent3.clone().multiplyScalar(1.5);
  const dummy = new Object3D();
  const tmpColor = new Color();
  const pagePosition = (i: number, time: number, out: Vector3) => {
    const s = specs[i];
    const a = s.a + time * motion * (0.36 / s.r);
    return out.set(Math.cos(a) * s.r, s.y, Math.sin(a) * s.r);
  };

  /* Citation beams */
  const beams: Beam[] = Array.from({ length: 4 }, () => {
    const positions = new Float32Array(6);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    const line = new Line(
      geometry,
      dynamic(new LineBasicMaterial({ color: PALETTE.accent3.clone().multiplyScalar(1.4), transparent: true, depthWrite: false, blending: AdditiveBlending })),
    );
    line.frustumCulled = false;
    line.visible = false;
    ringGroup.add(line);
    return { line, positions, page: 0, t: 0, active: false };
  });
  let nextBeam = 0.6;

  const spark = new Sprite(
    dynamic(new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent3, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })),
  );
  spark.scale.setScalar(0.8);
  ringGroup.add(spark);
  let sparkLevel = 0;

  const from = new Vector3();
  const to = new Vector3();

  return {
    group,
    update(time, dt, _near, fade) {
      planetMat.uniforms.uTime.value = time * motion;

      // Fire a new beam now and then
      nextBeam -= dt;
      if (nextBeam <= 0 && motion) {
        const beam = beams.find((b) => !b.active);
        if (beam) {
          beam.active = true;
          beam.t = 0;
          beam.page = Math.floor(rand() * count);
          specs[beam.page].lit = 1;
        }
        nextBeam = 0.55 + rand() * 0.6;
      }

      // Pages
      for (let i = 0; i < count; i++) {
        const s = specs[i];
        pagePosition(i, time, from);
        dummy.position.copy(from);
        dummy.rotation.set(time * s.spin * 0.3 * motion, -Math.atan2(from.z, from.x) + Math.PI / 2, s.spin * 0.4);
        dummy.updateMatrix();
        pages.setMatrixAt(i, dummy.matrix);
        s.lit = Math.max(0, s.lit - dt * 1.1);
        pages.setColorAt(i, tmpColor.copy(dim).lerp(bright, s.lit));
      }
      pages.instanceMatrix.needsUpdate = true;
      if (pages.instanceColor) pages.instanceColor.needsUpdate = true;

      // Beams grow from the page to the planet, then fade
      let sparkOn = false;
      for (const beam of beams) {
        if (!beam.active) continue;
        beam.t += dt / 0.95;
        pagePosition(beam.page, time, from);
        to.copy(from).normalize().multiplyScalar(RADIUS * 1.01);
        const grow = Math.min(1, beam.t * 2.2);
        const head = from.clone().lerp(to, grow);
        beam.positions.set([from.x, from.y, from.z, head.x, head.y, head.z]);
        beam.line.geometry.attributes.position.needsUpdate = true;
        (beam.line.material as LineBasicMaterial).opacity = Math.min(1, (1 - beam.t) * 2) * fade;
        beam.line.visible = true;
        if (grow >= 1 && beam.t < 0.8) {
          spark.position.copy(to);
          sparkOn = true;
        }
        if (beam.t >= 1) {
          beam.active = false;
          beam.line.visible = false;
        }
      }
      sparkLevel = sparkOn ? 0.7 : Math.max(0, sparkLevel - dt * 3);
      spark.material.opacity = sparkLevel * fade;
    },
    dispose() {
      disposeTree(group);
      pageTex.dispose();
    },
  };
}
