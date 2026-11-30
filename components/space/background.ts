/**
 * Everything between the stations: a deep starfield that twinkles, coloured nebula
 * clouds, dust that stretches into warp streaks when you scroll fast, and the odd
 * shooting star.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineSegments,
  Points,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
  type PerspectiveCamera,
  type Texture,
} from "three";
import { GLSL_SOFT_POINT, PALETTE, clamp, disposeTree, nebulaTexture } from "./shared";
import { seeded } from "./stations/shapes";
import { JOURNEY } from "./journey";

export type Background = {
  group: Group;
  update(time: number, dt: number, camera: PerspectiveCamera, velocity: Vector3, speed: number): void;
  dispose(): void;
};

const starVertex = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkle;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(aSize * uPixelRatio * 160.0 / -view.z, 1.0, 3.5 * uPixelRatio);
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aPhase * 2.4) + aPhase * 40.0);
    vAlpha = mix(1.0, twinkle, uTwinkle);
    vColor = aColor;
  }
`;

const starFragment = /* glsl */ `
  ${GLSL_SOFT_POINT}
  uniform float uBrightness;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(vColor * uBrightness, softPoint() * vAlpha);
    #include <colorspace_fragment>
  }
`;

const streakVertex = /* glsl */ `
  attribute float aTail;
  varying float vTail;
  void main() {
    vTail = aTail;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const streakFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vTail;
  void main() {
    gl_FragColor = vec4(uColor, (1.0 - vTail) * uOpacity);
    #include <colorspace_fragment>
  }
`;

export function createBackground(opts: {
  small: boolean;
  reduceMotion: boolean;
  pixelRatio: number;
}): Background {
  const group = new Group();
  const rand = seeded(2024);
  const textures: Texture[] = [];

  /* ---------- Stars ---------- */
  const starCount = opts.small ? 4500 : 9000;
  const starPos = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starPhase = new Float32Array(starCount);
  const starColor = new Float32Array(starCount * 3);
  const tints = [PALETTE.white, PALETTE.white, new Color("#cfe0ff"), PALETTE.accent, PALETTE.accent2, new Color("#ffe2b8")];
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (rand() - 0.5) * 460;
    starPos[i * 3 + 1] = (rand() - 0.5) * 300;
    starPos[i * 3 + 2] = 200 - rand() * 760;
    // Mostly faint pinpricks, with only a few larger stars
    starSize[i] = 0.3 + Math.pow(rand(), 5) * 1.5;
    starPhase[i] = rand();
    const c = tints[Math.floor(rand() * tints.length)];
    starColor.set([c.r, c.g, c.b], i * 3);
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute("position", new BufferAttribute(starPos, 3));
  starGeometry.setAttribute("aSize", new BufferAttribute(starSize, 1));
  starGeometry.setAttribute("aPhase", new BufferAttribute(starPhase, 1));
  starGeometry.setAttribute("aColor", new BufferAttribute(starColor, 3));
  const starMat = new ShaderMaterial({
    vertexShader: starVertex,
    fragmentShader: starFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: opts.pixelRatio },
      uTwinkle: { value: opts.reduceMotion ? 0 : 1 },
      // Overall star brightness: lower = dimmer (kept low so stars don't bloom)
      uBrightness: { value: 0.45 },
    },
  });
  const stars = new Points(starGeometry, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  /* ---------- Nebula clouds near each station ---------- */
  const cloudTextures = [nebulaTexture(3), nebulaTexture(11), nebulaTexture(29)];
  textures.push(...cloudTextures);
  const cloudColors = [PALETTE.accent2, PALETTE.accent, PALETTE.accent3, new Color("#ff7ab6")];
  const clouds: Sprite[] = [];
  JOURNEY.forEach((stop, i) => {
    const perStop = opts.small ? 1 : 2;
    for (let k = 0; k < perStop; k++) {
      const material = new SpriteMaterial({
        map: cloudTextures[(i + k) % cloudTextures.length],
        color: cloudColors[(i * 2 + k) % cloudColors.length],
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        // Faint, so overlapping clouds never add up to a white glare
        opacity: 0.1 + rand() * 0.06,
        rotation: rand() * Math.PI * 2,
      });
      const cloud = new Sprite(material);
      const [cx, cy, cz] = stop.center;
      // Off to one side of the station (alternating), never straight behind it
      const side = (i + k) % 2 === 0 ? 1 : -1;
      cloud.position.set(cx + side * (40 + rand() * 40), cy + (rand() - 0.5) * 50, cz - 80 - rand() * 60);
      cloud.scale.setScalar(110 + rand() * 90);
      clouds.push(cloud);
      group.add(cloud);
    }
  });

  /* ---------- Dust that stretches into warp streaks ---------- */
  const dustCount = opts.small ? 500 : 1100;
  const dust = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dust[i * 3] = -80 + rand() * 170;
    dust[i * 3 + 1] = -40 + rand() * 90;
    dust[i * 3 + 2] = 40 - rand() * 400;
  }
  const streakPos = new Float32Array(dustCount * 6);
  const streakTail = new Float32Array(dustCount * 2);
  for (let i = 0; i < dustCount; i++) {
    streakPos.set([dust[i * 3], dust[i * 3 + 1], dust[i * 3 + 2]], i * 6);
    streakPos.set([dust[i * 3], dust[i * 3 + 1], dust[i * 3 + 2]], i * 6 + 3);
    streakTail[i * 2] = 0;
    streakTail[i * 2 + 1] = 1;
  }
  const streakGeometry = new BufferGeometry();
  const streakAttr = new BufferAttribute(streakPos, 3);
  streakGeometry.setAttribute("position", streakAttr);
  streakGeometry.setAttribute("aTail", new BufferAttribute(streakTail, 1));
  const streakMat = new ShaderMaterial({
    vertexShader: streakVertex,
    fragmentShader: streakFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color("#9fb4ff") }, uOpacity: { value: 0 } },
  });
  const streaks = new LineSegments(streakGeometry, streakMat);
  streaks.frustumCulled = false;
  group.add(streaks);

  /* ---------- Shooting star ---------- */
  const meteorPos = new Float32Array(2 * 3);
  const meteorGeometry = new BufferGeometry();
  const meteorAttr = new BufferAttribute(meteorPos, 3);
  meteorGeometry.setAttribute("position", meteorAttr);
  meteorGeometry.setAttribute("aTail", new BufferAttribute(new Float32Array([0, 1]), 1));
  const meteorMat = new ShaderMaterial({
    vertexShader: streakVertex,
    fragmentShader: streakFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color("#ffffff") }, uOpacity: { value: 0 } },
  });
  const meteor = new Line(meteorGeometry, meteorMat);
  meteor.frustumCulled = false;
  group.add(meteor);
  const meteorState = { t: 1, wait: 3, start: new Vector3(), dir: new Vector3() };
  const forward = new Vector3();
  const side = new Vector3();
  const up = new Vector3();

  function launchMeteor(camera: PerspectiveCamera) {
    camera.getWorldDirection(forward);
    side.crossVectors(forward, camera.up).normalize();
    up.crossVectors(side, forward).normalize();
    const distance = 60 + rand() * 40;
    meteorState.start
      .copy(camera.position)
      .addScaledVector(forward, distance)
      .addScaledVector(side, (rand() - 0.5) * 70)
      .addScaledVector(up, 18 + rand() * 18);
    meteorState.dir
      .copy(side)
      .multiplyScalar(rand() < 0.5 ? -1 : 1)
      .addScaledVector(up, -0.45)
      .normalize();
    meteorState.t = 0;
  }

  /* ---------- Update ---------- */
  const tail = new Vector3();
  function update(time: number, dt: number, camera: PerspectiveCamera, velocity: Vector3, speed: number) {
    starMat.uniforms.uTime.value = time;
    if (!opts.reduceMotion) for (const cloud of clouds) cloud.material.rotation += dt * 0.006;

    // Warp streaks: dust points get a tail pointing back along the camera's motion
    const warp = opts.reduceMotion ? 0 : clamp((speed - 0.08) / 0.9, 0, 1);
    // Kept subtle: long jumps (menu links) would otherwise wash the screen white
    streakMat.uniforms.uOpacity.value = warp * 0.28;
    streaks.visible = warp > 0.01;
    if (streaks.visible) {
      tail.copy(velocity).multiplyScalar(-clamp(0.05 + speed * 0.03, 0, 0.18));
      for (let i = 0; i < dustCount; i++) {
        streakPos[i * 6 + 3] = dust[i * 3] + tail.x;
        streakPos[i * 6 + 4] = dust[i * 3 + 1] + tail.y;
        streakPos[i * 6 + 5] = dust[i * 3 + 2] + tail.z;
      }
      streakAttr.needsUpdate = true;
    }

    // Shooting star every few seconds
    if (!opts.reduceMotion) {
      if (meteorState.t >= 1) {
        meteorState.wait -= dt;
        meteorMat.uniforms.uOpacity.value = 0;
        if (meteorState.wait <= 0) {
          launchMeteor(camera);
          meteorState.wait = 5 + rand() * 6;
        }
      } else {
        meteorState.t = Math.min(1, meteorState.t + dt / 0.9);
        const head = meteorState.start.clone().addScaledVector(meteorState.dir, meteorState.t * 55);
        const back = head.clone().addScaledVector(meteorState.dir, -9);
        meteorPos.set([head.x, head.y, head.z, back.x, back.y, back.z]);
        meteorAttr.needsUpdate = true;
        meteorMat.uniforms.uOpacity.value = Math.sin(meteorState.t * Math.PI) * 0.9;
      }
    }
  }

  return {
    group,
    update,
    dispose() {
      disposeTree(group);
      textures.forEach((t) => t.dispose());
    },
  };
}
