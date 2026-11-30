/**
 * Station 4, E-commerce Stock Management: a dark planet with a glowing grid and an
 * asteroid belt of inventory cubes. Every few seconds two orders race from the planet
 * for the same cube. The first one wins and carries it home; the second arrives to
 * find it gone and bursts red. One item, two buyers, one sale.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  QuadraticBezierCurve3,
  RingGeometry,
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
  easeInOutCubic,
  makeAtmosphere,
  seeded,
  type Station,
  type StationContext,
} from "./common";

const RADIUS = 1.6;
const CUBE = 0.15;

const planetFragment = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  uniform vec3 uBase;
  uniform vec3 uGrid;
  uniform vec3 uRim;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;
  ${GLSL_NOISE}
  void main() {
    vec3 n = normalize(vPos);
    float lon = atan(n.z, n.x) / 6.28318 + 0.5;
    float lat = asin(n.y) / 3.14159 + 0.5;
    float gx = fract(lon * 28.0 + uTime * 0.02);
    float gy = fract(lat * 14.0);
    float d = min(min(gx, 1.0 - gx), min(gy, 1.0 - gy));
    float line = 1.0 - smoothstep(0.0, 0.05, d);
    float land = smoothstep(0.5, 0.64, fbm3(n * 2.3));
    vec3 c = mix(uBase, uBase * 2.0, land) + uGrid * line * (0.15 + 0.35 * land);
    float light = max(dot(vNormal, normalize(vec3(-0.5, 0.4, 0.75))), 0.0) * 0.75 + 0.18;
    float rim = pow(1.0 - max(dot(vNormal, vView), 0.0), 3.0);
    gl_FragColor = vec4(c * light + uRim * rim * 0.55, uFade);
    #include <colorspace_fragment>
  }
`;

type Order = { mesh: Mesh; glow: Sprite; curve: QuadraticBezierCurve3; t: number; duration: number; done: boolean };

export function createStockWorld(ctx: StationContext): Station {
  const group = new Group();
  group.position.copy(ctx.center);
  const rand = seeded(1301);
  const motion = ctx.reduceMotion ? 0 : 1;

  /* Planet */
  const planetMat = new ShaderMaterial({
    vertexShader: SPHERE_VERTEX,
    fragmentShader: planetFragment,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uBase: { value: new Color("#0b1329") },
      uGrid: { value: PALETTE.accent3.clone().multiplyScalar(0.8) },
      uRim: { value: PALETTE.warm.clone().lerp(PALETTE.accent2, 0.4) },
    },
  });
  group.add(new Mesh(new SphereGeometry(RADIUS, 96, 64), planetMat));
  group.add(makeAtmosphere(RADIUS * 1.22, PALETTE.accent2, 0.35));
  const LIGHT = 18;
  const light = new PointLight(0xffe7c2, LIGHT, 0, 1.6);
  light.position.set(2, 3, 4);
  group.add(light);

  /* Belt of inventory cubes */
  const belt = new Group();
  belt.rotation.set(0.45, 0, 0.18);
  group.add(belt);
  const count = ctx.small ? 120 : 240;
  const cubes = new InstancedMesh(
    new BoxGeometry(CUBE, CUBE, CUBE),
    new MeshStandardMaterial({ roughness: 0.35, metalness: 0.35 }),
    count,
  );
  belt.add(cubes);
  const tints = [new Color("#8a97b8"), new Color("#8a97b8"), new Color("#8a97b8"), PALETTE.accent, PALETTE.accent2];
  const specs = Array.from({ length: count }, (_, i) => {
    cubes.setColorAt(i, tints[Math.floor(rand() * tints.length)]);
    return {
      r: 2.6 + rand() * 1.1,
      a: rand() * Math.PI * 2,
      y: (rand() - 0.5) * 0.28,
      size: 0.6 + rand() * 0.75,
      spin: new Vector3(rand(), rand(), rand()).multiplyScalar(1.6),
      soldUntil: 0,
    };
  });
  const dummy = new Object3D();
  const cubePosition = (i: number, time: number, out: Vector3) => {
    const s = specs[i];
    const a = s.a + time * motion * (0.55 / s.r);
    return out.set(Math.cos(a) * s.r, s.y, Math.sin(a) * s.r);
  };

  /* The race */
  const makeOrder = (color: Color): Order => {
    const mesh = new Mesh(new SphereGeometry(0.07, 16, 12), new MeshBasicMaterial({ color: color.clone().multiplyScalar(1.4) }));
    const glow = new Sprite(
      new SpriteMaterial({ map: ctx.glow, color, transparent: true, opacity: 0.6, depthWrite: false, blending: AdditiveBlending }),
    );
    glow.scale.setScalar(0.7);
    mesh.add(glow);
    mesh.visible = false;
    belt.add(mesh);
    return { mesh, glow, curve: new QuadraticBezierCurve3(new Vector3(), new Vector3(), new Vector3()), t: 0, duration: 1, done: true };
  };
  const winner = makeOrder(PALETTE.accent3);
  const loser = makeOrder(PALETTE.warm);

  const prize = new Mesh(new BoxGeometry(CUBE * 1.5, CUBE * 1.5, CUBE * 1.5), new MeshBasicMaterial({ color: PALETTE.accent3.clone().multiplyScalar(1.5) }));
  const prizeGlow = new Sprite(
    new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent3, transparent: true, opacity: 0.5, depthWrite: false, blending: AdditiveBlending }),
  );
  prizeGlow.scale.setScalar(0.9);
  prize.add(prizeGlow);
  prize.visible = false;
  belt.add(prize);

  const burst = new Mesh(
    new RingGeometry(0.2, 0.26, 48),
    dynamic(new MeshBasicMaterial({ color: PALETTE.danger.clone().multiplyScalar(1.4), transparent: true, depthWrite: false, blending: AdditiveBlending })),
  );
  burst.visible = false;
  belt.add(burst);
  const beltInverse = belt.quaternion.clone().invert();

  const race = { phase: "idle" as "idle" | "race" | "deliver", wait: 1.2, target: -1, deliverT: 0, burstT: 1 };
  const targetPos = new Vector3();
  const prizeFrom = new Vector3();
  const tmp = new Vector3();

  function startRace(time: number) {
    let k = Math.floor(rand() * count);
    for (let tries = 0; tries < 10 && specs[k].soldUntil > time; tries++) k = Math.floor(rand() * count);
    race.target = k;
    race.phase = "race";
    cubePosition(k, time, targetPos);
    const launch = (order: Order, side: number, duration: number) => {
      const dir = targetPos.clone().normalize();
      const start = dir.clone().applyAxisAngle(new Vector3(0, 1, 0), side * 1.1).multiplyScalar(RADIUS * 1.02);
      order.curve.v0.copy(start);
      order.curve.v1.copy(start).add(targetPos).multiplyScalar(0.5).normalize().multiplyScalar(RADIUS + 1.6);
      order.curve.v1.y += 0.6 * side;
      order.t = 0;
      order.duration = duration;
      order.done = false;
      order.mesh.visible = true;
    };
    launch(winner, 1, 0.85);
    launch(loser, -1, 1.25);
    prize.visible = true;
  }

  return {
    group,
    update(time, dt, _near, fade) {
      planetMat.uniforms.uTime.value = time * motion;
      light.intensity = LIGHT * fade;

      // Cubes orbit and tumble; sold ones are hidden until restocked
      for (let i = 0; i < count; i++) {
        const s = specs[i];
        cubePosition(i, time, dummy.position);
        dummy.rotation.set(time * s.spin.x * motion, time * s.spin.y * motion, time * s.spin.z * motion);
        const hidden = s.soldUntil > time || (i === race.target && race.phase !== "idle");
        dummy.scale.setScalar(hidden ? 0.0001 : s.size);
        dummy.updateMatrix();
        cubes.setMatrixAt(i, dummy.matrix);
      }
      cubes.instanceMatrix.needsUpdate = true;
      if (!motion) return;

      if (race.phase === "idle") {
        race.wait -= dt;
        if (race.wait <= 0) startRace(time);
      } else {
        // The prize keeps orbiting until someone takes it
        if (race.phase === "race") {
          cubePosition(race.target, time, targetPos);
          prize.position.copy(targetPos);
          prize.rotation.set(time * 2, time * 1.4, 0);
        }
        for (const order of [winner, loser]) {
          if (order.done) continue;
          order.t = Math.min(1, order.t + dt / order.duration);
          order.curve.v2.copy(race.phase === "race" ? targetPos : prizeFrom);
          order.curve.getPoint(easeInOutCubic(order.t), order.mesh.position);
          if (order.t >= 1) {
            order.done = true;
            if (order === winner) {
              // Sold: carry the cube back to the planet
              race.phase = "deliver";
              race.deliverT = 0;
              prizeFrom.copy(targetPos);
            } else {
              // Too late: out of stock
              order.mesh.visible = false;
              burst.position.copy(prizeFrom.lengthSq() > 0 ? prizeFrom : targetPos);
              race.burstT = 0;
              burst.visible = true;
            }
          }
        }
        if (race.phase === "deliver") {
          race.deliverT = Math.min(1, race.deliverT + dt / 0.8);
          const k = easeInOutCubic(race.deliverT);
          tmp.copy(prizeFrom).normalize().multiplyScalar(RADIUS);
          prize.position.lerpVectors(prizeFrom, tmp, k);
          prize.scale.setScalar(1 - k * 0.9);
          winner.mesh.position.copy(prize.position);
          if (race.deliverT >= 1) {
            prize.visible = false;
            prize.scale.setScalar(1);
            winner.mesh.visible = false;
            specs[race.target].soldUntil = time + 3;
            if (loser.done) {
              race.phase = "idle";
              race.wait = 1.1;
              race.target = -1;
            }
          }
        }
        if (race.phase === "deliver" && race.deliverT >= 1 && loser.done) {
          race.phase = "idle";
          race.wait = 1.1;
          race.target = -1;
        }
      }

      if (race.burstT < 1) {
        race.burstT = Math.min(1, race.burstT + dt / 0.7);
        // Face the camera: undo the belt's tilt, then apply the camera's rotation
        burst.quaternion.copy(beltInverse).multiply(ctx.camera.quaternion);
        burst.scale.setScalar(1 + race.burstT * 3);
        (burst.material as MeshBasicMaterial).opacity = (1 - race.burstT) * fade;
        if (race.burstT >= 1) burst.visible = false;
      }
    },
    dispose() {
      disposeTree(group);
    },
  };
}
