import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { BOSS, CONSTANTS } from '../../core/constants';
import { groundY, seaHeight } from '../../core/terrain/terrain';
import { smoothstep } from '../calc/camera';
import { hexToLinear, rampColor } from '../calc/color-ramp';
import { createLanderModel } from '../models/lander';
import { createGlowPoints } from '../models/materials';
import { createMothershipModel } from '../models/mothership';
import { createPlanetModel } from '../models/planet';
import { createFighterModel, createWarlordModel } from '../models/xaugork';
import { addLights, addStars, aim, between, type CinematicSet } from './set';

const GROUND_SIZE = 900;
const GROUND_SEGMENTS = 110;
/** Where the Warlord fell, beside the lander's way up. */
const WRECK: readonly [number, number] = [14, -10];
const WRECK_SINK = 0.5;
const SMOKE = 260;
const SMOKE_RISE = 95;
const SMOKE_DRIFT = 28;
const SMOKE_RATE = 0.22;
const CLIMB = 150;
const CAMERA_AT: readonly [number, number] = [31, -26];
const CAMERA_LIFT = 4;
const SIGHT_SAMPLES = 24;
const STORM = new THREE.Color(0x15201c);
/** A puff's width in world units, projected as if the picture were 600 px tall. */
const SMOKE_PROJECTION = 580 * 9;

// Soft round puffs of dark smoke, larger far from the camera less than near it.
const SMOKE_VERTEX = `
  uniform float projection;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = projection / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

const SMOKE_FRAGMENT = `
  void main() {
    float away = length(gl_PointCoord - 0.5) * 2.0;
    float level = pow(max(0.0, 1.0 - away), 1.5);
    gl_FragColor = vec4(vec3(0.13, 0.14, 0.13), level * 0.35);
  }`;
const SKY_RADIUS = 2400;

const SKY_VERTEX = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Storm clouds, and a gap that opens on clear sky as the lander climbs.
const SKY_FRAGMENT = `
  uniform float open;
  uniform float time;
  varying vec3 vDirection;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec3 d = normalize(vDirection);
    float up = max(0.0, d.y);
    vec2 p = d.xz / (0.25 + up) * 3.0 + vec2(time * 0.03, 0.0);
    float clouds = noise(p) * 0.6 + noise(p * 2.3) * 0.4;
    vec3 storm = mix(vec3(0.07, 0.1, 0.09), vec3(0.2, 0.27, 0.24), clouds);
    float gap = smoothstep(1.0 - open * 0.06, 1.0 - open * 0.01, dot(d, normalize(vec3(-0.35, 0.8, 0.5))));
    vec3 clear = mix(vec3(0.45, 0.62, 0.78), vec3(0.9, 0.95, 1.0), gap);
    gl_FragColor = vec4(mix(storm, clear, gap * (0.7 + 0.3 * clouds)), 1.0);
  }`;

/**
 * The lander climbs away from Xaugora, seen from below and behind. On the ground the wreck of
 * the Warlord smokes, and the storm opens on a patch of sky (spec 8.2).
 */
export function createRiseSet(world: LevelConfig): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = STORM.clone();
  scene.fog = new THREE.Fog(STORM, 180, 820);
  const hemisphere = new THREE.HemisphereLight(0x9fb8a8, 0x101410, 0.7);
  const sun = new THREE.DirectionalLight(0xfff0d8, 0.4);
  sun.position.set(-0.35, 0.8, 0.5);
  scene.add(hemisphere, sun);

  const origin = groundY(world, [], 0, 0);
  const geometry = new THREE.PlaneGeometry(
    GROUND_SIZE,
    GROUND_SIZE,
    GROUND_SEGMENTS,
    GROUND_SEGMENTS,
  ).rotateX(-Math.PI / 2);
  const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(positions.count * 3);
  const palette = world.palette.map(hexToLinear);
  for (let i = 0; i < positions.count; i++) {
    const y = groundY(world, [], positions.getX(i), positions.getZ(i));
    positions.setY(i, y - origin);
    colors.set(rampColor(y / world.amp, world.seaLevel, palette), i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  scene.add(
    new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    ),
  );
  if (world.liquid !== 'none') {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(world.palette[1]),
        transparent: true,
        opacity: 0.8,
        roughness: 0.3,
      }),
    );
    sea.position.y = seaHeight(world) - origin;
    scene.add(sea);
  }

  const sky = { open: { value: 0 }, time: { value: 0 } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: sky,
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  scene.add(dome);

  // The fallen Warlord, tipped over, its shield gone and its eyes dim.
  const wreckY = groundY(world, [], WRECK[0], WRECK[1]) - origin - WRECK_SINK;
  const warlord = createWarlordModel(BOSS.BOSS_RADIUS);
  warlord.shield.visible = false;
  warlord.group.position.set(WRECK[0], wreckY, WRECK[1]);
  warlord.group.rotation.set(0.6, 0.4, 0.9);
  scene.add(warlord.group);
  const fire = new THREE.PointLight(0xff7a2a, 60, 40, 2);
  fire.position.set(WRECK[0], wreckY + 3, WRECK[1]);
  scene.add(fire);

  const smokePositions = new Float32Array(SMOKE * 3);
  const smokePhases = Array.from({ length: SMOKE }, () => Math.random());
  const smokeGeometry = new THREE.BufferGeometry();
  const smokeAttribute = new THREE.BufferAttribute(smokePositions, 3);
  smokeGeometry.setAttribute('position', smokeAttribute);
  const smoke = new THREE.Points(
    smokeGeometry,
    new THREE.ShaderMaterial({
      uniforms: { projection: { value: SMOKE_PROJECTION } },
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
  );
  smoke.frustumCulled = false;
  scene.add(smoke);

  const lander = createLanderModel();
  scene.add(lander.group);
  const rest = groundY(world, [], 0, 0) - origin + CONSTANTS.LANDER_CENTER_HEIGHT;
  // The camera stands behind the lander, above every rise between them, so nothing hides it.
  let highest = rest;
  for (let i = 0; i <= SIGHT_SAMPLES; i++) {
    const k = i / SIGHT_SAMPLES;
    highest = Math.max(
      highest,
      groundY(world, [], CAMERA_AT[0] * k, CAMERA_AT[1] * k) - origin,
      groundY(
        world,
        [],
        CAMERA_AT[0] * k + WRECK[0] * (1 - k),
        CAMERA_AT[1] * k + WRECK[1] * (1 - k),
      ) - origin,
    );
  }
  const cameraY = highest + CAMERA_LIFT;
  const wreckView: [number, number, number] = [WRECK[0], wreckY - 3, WRECK[1]];

  let time = 0;
  return {
    scene,
    near: 0.5,
    far: SKY_RADIUS * 2,
    draw({ progress, seconds, camera }) {
      time += seconds;
      sky.time.value = time;
      sky.open.value = smoothstep(progress, 0.2, 1);
      sun.intensity = 0.4 + 1.8 * sky.open.value;
      fire.intensity = 50 + 25 * Math.sin(time * 13) * Math.sin(time * 7.3);

      smokePhases.forEach((phase, i) => {
        const age = (time * SMOKE_RATE + phase) % 1;
        smokePositions.set(
          [
            WRECK[0] + age * SMOKE_DRIFT + Math.sin(phase * 40) * (2 + age * 14),
            wreckY + 2 + age * SMOKE_RISE,
            WRECK[1] + Math.cos(phase * 30) * (2 + age * 14),
          ],
          i * 3,
        );
      });
      smokeAttribute.needsUpdate = true;

      const climb = smoothstep(progress, 0.08, 1) ** 1.3;
      const y = rest + CLIMB * climb;
      lander.group.position.set(0, y, 0);
      lander.flame.visible = true;
      lander.flame.scale.y = 1.6;
      lander.light.intensity = 4;
      // Below and behind the lander, low by the wreck, as it climbs away.
      aim(
        camera,
        [CAMERA_AT[0], cameraY + climb * 40, CAMERA_AT[1]],
        between(wreckView, [0, y + 1, 0], smoothstep(progress, 0.05, 0.45)),
      );
    },
  };
}

const PLANET_BELOW = 190;
const FIGHTERS = 6;
const FIGHTER_SCALE = 7;
const FIGHTER_RING = 70;
const FIGHTER_LEAVE = 900;

/**
 * The mothership above Xaugora. A wing of Xaugork fighters breaks formation around it and
 * leaves without firing (spec 8.2).
 */
export function createRetreatSet(world: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  addLights(scene);

  const planet = createPlanetModel(world, planetDetail);
  planet.group.position.set(0, -world.radius - PLANET_BELOW, 0);
  scene.add(planet.group);

  const ship = createMothershipModel();
  scene.add(ship.group);

  const fighters = Array.from({ length: FIGHTERS }, (_, i) => {
    const fighter = createFighterModel();
    fighter.group.scale.setScalar(FIGHTER_SCALE);
    scene.add(fighter.group);
    const angle = (i / FIGHTERS) * Math.PI * 2;
    const start = new THREE.Vector3(
      Math.cos(angle) * FIGHTER_RING,
      30,
      Math.sin(angle) * FIGHTER_RING,
    );
    // Away from the ship and down toward their world, each its own way.
    const away = new THREE.Vector3(Math.cos(angle) * 0.6, -0.45, Math.sin(angle) * 0.6 + 0.5)
      .normalize()
      .multiplyScalar(FIGHTER_LEAVE);
    return { fighter, start, away, delay: (i % 3) * 0.08 };
  });
  const at = new THREE.Vector3();
  const ahead = new THREE.Vector3();

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ progress, seconds, camera }) {
      planet.group.rotateY(seconds * 0.012);
      ship.update(seconds);
      for (const { fighter, start, away, delay } of fighters) {
        const leave = smoothstep(progress, 0.2 + delay, 1) ** 2;
        at.copy(start).addScaledVector(away, leave);
        fighter.group.position.copy(at);
        // Facing the ship while they hold, and their way out once they break.
        ahead.copy(at).addScaledVector(away, 0.01 + leave);
        if (leave < 0.001) ahead.set(0, 20, 0);
        fighter.group.lookAt(ahead);
      }
      aim(
        camera,
        between([-200, 60, 170], [-240, 85, 205], smoothstep(progress, 0, 1)),
        [0, 10, 0],
      );
    },
  };
}

const GALAXY_STARS = 24000;
const GALAXY_RADIUS = 3000;
const GALAXY_ARMS = 2;
const GALAXY_WIND = 3.2;
const GALAXY_SPIN = 0.03;
const GALAXY_TILT = 0.5;

/** The camera pulls back through the stars until the whole galaxy turns in the picture. */
export function createGalaxySet(): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene, 20000);

  const positions = new Float32Array(GALAXY_STARS * 3);
  const colors = new Float32Array(GALAXY_STARS * 3);
  const core = new THREE.Color(0xffe6b8);
  const arm = new THREE.Color(0xa8c8ff);
  const nebula = new THREE.Color(0xff8ad0);
  const color = new THREE.Color();
  for (let i = 0; i < GALAXY_STARS; i++) {
    const r = Math.random() ** 1.6 * GALAXY_RADIUS;
    const branch = ((i % GALAXY_ARMS) / GALAXY_ARMS) * Math.PI * 2;
    const angle = branch + (r / GALAXY_RADIUS) * GALAXY_WIND + (Math.random() - 0.5) * 0.6;
    const scatter = (1 - r / GALAXY_RADIUS) * 120 + 40;
    positions.set(
      [
        Math.cos(angle) * r + (Math.random() - 0.5) * scatter,
        (Math.random() - 0.5) * scatter * 0.5,
        Math.sin(angle) * r + (Math.random() - 0.5) * scatter,
      ],
      i * 3,
    );
    color.copy(core).lerp(arm, Math.min(1, r / (GALAXY_RADIUS * 0.5)));
    if (Math.random() < 0.03) color.copy(nebula);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const galaxy = new THREE.Group();
  galaxy.rotation.x = GALAXY_TILT;
  galaxy.add(
    new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 1.6,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  galaxy.add(createGlowPoints([{ position: [0, 0, 0], color: 0xffd9a0, size: 1400 }]));
  scene.add(galaxy);

  return {
    scene,
    near: 1,
    far: 40000,
    draw({ progress, seconds, camera }) {
      galaxy.rotation.y += seconds * GALAXY_SPIN;
      const back = smoothstep(progress, 0, 1);
      aim(
        camera,
        between([900, 60, 900], [0, 3600, 7200], back),
        between([0, 0, 0], [0, -300, 0], back),
      );
    },
  };
}
