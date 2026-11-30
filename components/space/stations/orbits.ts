/**
 * Station 2, Experience: a blue star (the company) with a planet for each project
 * orbiting it on tilted elliptical paths. The planet for the card being read grows,
 * gets a pulsing ring, and its label brightens.
 */
import {
  AdditiveBlending,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Texture,
} from "three";
import {
  GLSL_NOISE,
  PALETTE,
  SPHERE_VERTEX,
  damp,
  disposeTree,
  dynamic,
  labelTexture,
  type Station,
  type StationContext,
} from "./common";

const starFragment = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;
  ${GLSL_NOISE}
  void main() {
    float n = fbm3(vPos * 2.1 + vec3(0.0, uTime * 0.12, uTime * 0.08));
    float spots = fbm3(vPos * 5.5 - vec3(uTime * 0.18));
    vec3 c = mix(uColorA, uColorB, smoothstep(0.25, 0.75, n));
    c += pow(spots, 3.0) * 0.8;
    float rim = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.0);
    c += uColorB * rim * 0.7;
    gl_FragColor = vec4(c * 0.72, uFade);
    #include <colorspace_fragment>
  }
`;

type Orbit = {
  pivot: Group;
  planet: Mesh;
  label: Sprite;
  line: LineLoop;
  a: number;
  b: number;
  speed: number;
  phase: number;
  size: number;
  grow: number;
};

export type OrbitsStation = Station & { setFocus(index: number): void };

export function createOrbits(ctx: StationContext, names: string[]): OrbitsStation {
  const group = new Group();
  group.position.copy(ctx.center);
  const textures: Texture[] = [];

  /* The star */
  const starMat = new ShaderMaterial({
    vertexShader: SPHERE_VERTEX,
    fragmentShader: starFragment,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uColorA: { value: PALETTE.accent.clone().multiplyScalar(0.6) },
      uColorB: { value: PALETTE.accent3.clone().lerp(PALETTE.accent, 0.35) },
    },
  });
  group.add(new Mesh(new SphereGeometry(1.45, 64, 48), starMat));
  const corona = new Sprite(
    dynamic(new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent, transparent: true, opacity: 0.3, depthWrite: false, blending: AdditiveBlending })),
  );
  corona.scale.setScalar(8);
  group.add(corona);
  const haze = new Sprite(
    new SpriteMaterial({ map: ctx.glow, color: PALETTE.accent2, transparent: true, opacity: 0.1, depthWrite: false, blending: AdditiveBlending }),
  );
  haze.scale.setScalar(24);
  group.add(haze);
  const LIGHT = 45;
  const light = new PointLight(0xcfe0ff, LIGHT, 0, 1.6);
  group.add(light);

  /* Planets */
  const colors = [PALETTE.accent3, PALETTE.accent2, PALETTE.warm];
  const layout = [
    { a: 4.4, ecc: 0.9, tilt: 0.2, node: 0.4, speed: 0.42, size: 0.46 },
    { a: 6.5, ecc: 0.86, tilt: -0.14, node: 1.6, speed: 0.29, size: 0.6 },
    { a: 8.7, ecc: 0.92, tilt: 0.28, node: 2.7, speed: 0.21, size: 0.4 },
  ];
  const orbits: Orbit[] = names.slice(0, 3).map((name, i) => {
    const spec = layout[i % layout.length];
    const pivot = new Group();
    pivot.rotation.set(spec.tilt, spec.node, 0);
    group.add(pivot);

    const points: Vector3[] = [];
    for (let k = 0; k < 128; k++) {
      const t = (k / 128) * Math.PI * 2;
      points.push(new Vector3(Math.cos(t) * spec.a, 0, Math.sin(t) * spec.a * spec.ecc));
    }
    const line = new LineLoop(
      new BufferGeometry().setFromPoints(points),
      dynamic(new LineBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.28, depthWrite: false })),
    );
    pivot.add(line);

    const color = colors[i % colors.length];
    const planet = new Mesh(
      new SphereGeometry(spec.size, 48, 32),
      new MeshStandardMaterial({ color: color.clone().multiplyScalar(0.8), roughness: 0.75, metalness: 0.05, emissive: color.clone().multiplyScalar(0.05) }),
    );
    pivot.add(planet);

    const tex = labelTexture(name, "", "#e9ecf5", ctx.font);
    textures.push(tex.texture);
    const label = new Sprite(dynamic(new SpriteMaterial({ map: tex.texture, transparent: true, depthTest: false, opacity: 0.6 })));
    label.scale.set(0.42 * tex.aspect, 0.42, 1);
    label.renderOrder = 10;
    group.add(label);

    return { pivot, planet, label, line, a: spec.a, b: spec.a * spec.ecc, speed: spec.speed, phase: i * 2.1, size: spec.size, grow: 1 };
  });

  /* Pulsing ring around the focused planet */
  const ring = new Mesh(
    new RingGeometry(0.8, 0.86, 64),
    dynamic(new MeshBasicMaterial({ color: PALETTE.accent2.clone().multiplyScalar(1.1), transparent: true, depthWrite: false, blending: AdditiveBlending })),
  );
  group.add(ring);

  let focus = 0;
  const world = new Vector3();
  const local = new Vector3();

  return {
    group,
    setFocus(index) {
      focus = index;
    },
    update(time, dt, near, fade) {
      starMat.uniforms.uTime.value = time;
      light.intensity = LIGHT * fade;
      const motion = ctx.reduceMotion ? 0 : 1;
      orbits.forEach((o, i) => {
        const t = o.phase + time * o.speed * motion;
        o.planet.position.set(Math.cos(t) * o.a, 0, Math.sin(t) * o.b);
        o.planet.rotation.y = time * 0.4 * motion;
        const active = i === focus;
        o.grow = damp(o.grow, active ? 1.35 : 1, 6, dt);
        o.planet.scale.setScalar(o.grow);
        (o.line.material as LineBasicMaterial).opacity = (active ? 0.6 : 0.2) * fade;
        o.label.material.opacity = (active ? 1 : 0.55) * near * fade;

        // Label floats above the planet (in this station's space)
        o.planet.getWorldPosition(world);
        local.copy(world).sub(group.position);
        o.label.position.copy(local).add(new Vector3(0, o.size * o.grow + 0.45, 0));
        if (active) {
          ring.position.copy(local);
          ring.quaternion.copy(ctx.camera.quaternion);
          const pulse = ctx.reduceMotion ? 0.5 : (time * 0.8) % 1;
          ring.scale.setScalar(o.size * o.grow * (1.5 + pulse * 0.9));
          (ring.material as MeshBasicMaterial).opacity = (1 - pulse) * 0.8 * near * fade;
        }
      });
      ring.visible = focus >= 0 && focus < orbits.length;
      corona.material.opacity = (0.26 + 0.06 * Math.sin(time * 1.3) * motion) * fade;
    },
    dispose() {
      disposeTree(group);
      textures.forEach((t) => t.dispose());
    },
  };
}
