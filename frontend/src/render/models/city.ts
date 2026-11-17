import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beaconLevel, blockLit, starsOut } from '../calc/cinematic';

export interface CityModel {
  group: THREE.Group;
  /** From fully lit, 0, to dark, 1. The sky and the stars follow it. */
  setDarkness(darkness: number): void;
  /**
   * The sky from dusk, 0, to night, 1, and how visible the stars are, apart from how lit the
   * city is. Call it after setDarkness.
   */
  setSky(night: number, stars: number): void;
  update(seconds: number): void;
}

const ROWS = 34;
const COLUMNS = 34;
const BLOCK = 26;
/** Neighbouring blocks share their moment of going dark, in squares this many blocks wide. */
const BLOCK_GROUP = 5;
const CITY_RADIUS = 340;
const SKY_RADIUS = 1400;
const GROUND_SIZE = 4000;

/** Buildings this tall carry a stepped crown, and the tallest an antenna with a beacon. */
const CROWN_FROM = 90;
const CROWN_WIDTH = 0.62;
const CROWN_HEIGHT = 0.28;
const ANTENNA_FROM = 135;
const ANTENNA_HEIGHT = 0.22;
const ANTENNA_WIDTH = 1.2;
const BEACON_COLOR = new THREE.Color(0xff3a2a);
const BEACON_SIZE = 5;

const LAMP_STEP = 8;
const LAMP_HEIGHT = 1.5;
const LAMP_SIZE = 3.2;

const STAR_COUNT = 900;
const STAR_DISTANCE = 1300;
/** Only the stars above the horizon, where the sky is. */
const STAR_HORIZON = 0.03;

// A building is a box of height 1 scaled up, so its windows come from the position in the world.
const BUILDING_VERTEX = `
  attribute float seed;
  varying vec3 vWorld;
  varying vec3 vNormalLocal;
  varying float vSeed;
  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalLocal = normal;
    vSeed = seed;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const BUILDING_FRAGMENT = `
  uniform float darkness;
  uniform float time;
  uniform vec3 fogColor;
  varying vec3 vWorld;
  varying vec3 vNormalLocal;
  varying float vSeed;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
  }

  void main() {
    vec3 wall = vec3(0.045, 0.055, 0.085);
    float lit = 0.0;
    vec3 window = vec3(0.0);
    if (abs(vNormalLocal.y) < 0.5) {
      float across = abs(vNormalLocal.x) > 0.5 ? vWorld.z : vWorld.x;
      vec2 grid = vec2(across / 3.2, vWorld.y / 4.2);
      vec2 cell = floor(grid);
      vec2 inCell = fract(grid);
      float shape = step(0.2, inCell.x) * step(inCell.x, 0.8) * step(0.25, inCell.y) * step(inCell.y, 0.75);
      float pick = hash(cell + vSeed * 91.0);
      float occupied = step(0.42, pick);
      // A whole block goes before its neighbours, and a window flickers just before it goes.
      float turn = vSeed * 0.7 + hash(cell + 7.0) * 0.3;
      float until = smoothstep(darkness - 0.02, darkness + 0.02, turn);
      float near = 1.0 - smoothstep(0.0, 0.05, abs(turn - darkness));
      float flicker = 1.0 - near * step(0.5, fract(time * (4.0 + pick * 9.0) + pick * 10.0));
      lit = shape * occupied * until * flicker;
      window = mix(vec3(1.0, 0.72, 0.36), vec3(0.72, 0.85, 1.0), step(0.8, pick)) * (0.75 + pick * 0.7);
    }
    vec3 color = wall + window * lit;
    float distanceToCamera = length(cameraPosition - vWorld);
    float haze = 1.0 - exp(-pow(distanceToCamera / 1500.0, 2.0));
    gl_FragColor = vec4(mix(color, fogColor, haze * (1.0 - lit * 0.6)), 1.0);
  }`;

const GROUND_VERTEX = `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// The streets glow under their lamps, and each one goes dark with its block.
const GROUND_FRAGMENT = `
  uniform float darkness;
  uniform vec3 fogColor;
  varying vec3 vWorld;
  const float BLOCK = ${BLOCK.toFixed(1)};
  const float HALF_ROWS = ${(ROWS / 2).toFixed(1)};
  const float HALF_COLUMNS = ${(COLUMNS / 2).toFixed(1)};
  const float GROUP = ${BLOCK_GROUP.toFixed(1)};
  const float CITY_RADIUS = ${CITY_RADIUS.toFixed(1)};

  float blockTurn(vec2 at) {
    float row = floor(at.y / BLOCK + HALF_ROWS);
    float column = floor(at.x / BLOCK + HALF_COLUMNS);
    return mod(floor(row / GROUP) * 7.0 + floor(column / GROUP) * 13.0, 11.0) / 11.0;
  }

  void main() {
    float away = length(vWorld.xz);
    float haze = smoothstep(420.0, 1350.0, away);
    vec2 inBlock = abs(fract(vWorld.xz / BLOCK) - 0.5) * BLOCK;
    float toStreet = min(inBlock.x, inBlock.y);
    float street = exp(-pow(toStreet / 4.0, 2.0));
    float turn = blockTurn(vWorld.xz);
    float lit = 1.0 - smoothstep(turn - 0.02, turn + 0.02, darkness);
    float inCity = 1.0 - smoothstep(CITY_RADIUS * 1.1, CITY_RADIUS * 1.4, away);
    vec3 glow = vec3(1.0, 0.72, 0.38) * street * lit * inCity * 0.3;
    gl_FragColor = vec4(mix(vec3(0.024, 0.027, 0.047) + glow, fogColor, haze), 1.0);
  }`;

const LAMP_VERTEX = `
  attribute float turn;
  attribute float phase;
  uniform float darkness;
  uniform float time;
  uniform float projection;
  varying float vLevel;
  varying float vHaze;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    float until = 1.0 - smoothstep(turn - 0.02, turn + 0.02, darkness);
    float near = 1.0 - smoothstep(0.0, 0.05, abs(turn - darkness));
    float flicker = 1.0 - near * step(0.5, fract(time * (5.0 + phase * 7.0) + phase * 10.0));
    vLevel = until * flicker;
    float distanceToCamera = length(cameraPosition - world.xyz);
    vHaze = 1.0 - exp(-pow(distanceToCamera / 1500.0, 2.0));
    gl_PointSize = ${LAMP_SIZE.toFixed(1)} * projection / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

const LAMP_FRAGMENT = `
  varying float vLevel;
  varying float vHaze;
  void main() {
    float away = length(gl_PointCoord - 0.5) * 2.0;
    float level = pow(max(0.0, 1.0 - away), 1.5) * vLevel * (1.0 - vHaze * 0.7);
    if (level < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 0.74, 0.4), level);
  }`;

/** The projection of a lamp's world size to pixels, as if the picture were 600 px tall. */
const LAMP_PROJECTION = 580;

const SKY_FRAGMENT = `
  uniform float night;
  varying vec3 vDirection;

  void main() {
    float up = max(0.0, normalize(vDirection).y);
    vec3 dusk = mix(vec3(0.95, 0.46, 0.26), vec3(0.14, 0.13, 0.36), pow(up, 0.45));
    vec3 nightSky = mix(vec3(0.11, 0.05, 0.07), vec3(0.012, 0.015, 0.04), pow(up, 0.4));
    gl_FragColor = vec4(mix(dusk, nightSky, night), 1.0);
  }`;

const SKY_VERTEX = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const heightAt = (x: number, z: number, random: () => number) => {
  const center = Math.exp(-(x * x + z * z) / (CITY_RADIUS * CITY_RADIUS));
  return 14 + random() * 22 + center * (40 + random() * 150);
};

/** A deterministic sequence, so that the city is the same in the intro and in the ending. */
function sequence(start: number): () => number {
  let state = start;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** The moment a block goes dark, shared with the shaders. */
const blockTurn = (row: number, column: number) =>
  ((Math.floor(row / BLOCK_GROUP) * 7 + Math.floor(column / BLOCK_GROUP) * 13) % 11) / 11;

interface Building {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  turn: number;
}

/** One set of boxes drawn with the buildings' material, each with the seed of its block. */
function instanced(
  material: THREE.ShaderMaterial,
  boxes: readonly { matrix: THREE.Matrix4; seed: number }[],
): THREE.InstancedMesh {
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const seeds = new Float32Array(boxes.length);
  const mesh = new THREE.InstancedMesh(geometry, material, boxes.length);
  boxes.forEach((box, i) => {
    mesh.setMatrixAt(i, box.matrix);
    seeds[i] = box.seed;
  });
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.frustumCulled = false;
  return mesh;
}

export interface CityOptions {
  /** An open square of this radius at the heart of the city, where the lander lands (spec 8.2). */
  plaza?: number;
}

export function createCityModel({ plaza = 0 }: CityOptions = {}): CityModel {
  const group = new THREE.Group();
  const random = sequence(4242);
  const darkness = { value: 0 };
  const night = { value: 0 };
  const time = { value: 0 };
  const fogColor = { value: new THREE.Color() };

  const buildings: Building[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const x = (column - COLUMNS / 2) * BLOCK + (random() - 0.5) * 6;
      const z = (row - ROWS / 2) * BLOCK + (random() - 0.5) * 6;
      const width = 11 + random() * 11;
      const depth = 11 + random() * 11;
      buildings.push({
        x,
        z,
        width,
        depth,
        height: heightAt(x, z, random),
        turn: blockTurn(row, column),
      });
    }
  }
  // The square is cleared after the city is laid out, so that the rest of it stays the same.
  for (let i = buildings.length - 1; i >= 0; i--) {
    const b = buildings[i]!;
    if (plaza > 0 && Math.hypot(b.x, b.z) < plaza + Math.max(b.width, b.depth) / 2) {
      buildings.splice(i, 1);
    }
  }

  const material = new THREE.ShaderMaterial({
    uniforms: { darkness, time, fogColor },
    vertexShader: BUILDING_VERTEX,
    fragmentShader: BUILDING_FRAGMENT,
  });
  const box = (b: Building, width: number, depth: number, lift: number, height: number) => ({
    matrix: new THREE.Matrix4().makeScale(width, height, depth).setPosition(b.x, lift, b.z),
    seed: b.turn,
  });
  group.add(
    instanced(
      material,
      buildings.map((b) => box(b, b.width, b.depth, 0, b.height)),
    ),
  );

  // The tallest carry a narrower crown, and the tallest of those an antenna with a beacon.
  const tall = buildings.filter((b) => b.height >= CROWN_FROM);
  group.add(
    instanced(
      material,
      tall.map((b) =>
        box(b, b.width * CROWN_WIDTH, b.depth * CROWN_WIDTH, b.height, b.height * CROWN_HEIGHT),
      ),
    ),
  );
  const towers = buildings.filter((b) => b.height >= ANTENNA_FROM);
  const antennaTop = (b: Building) => b.height * (1 + CROWN_HEIGHT + ANTENNA_HEIGHT);
  group.add(
    new THREE.Mesh(
      mergeGeometries(
        towers.map((b) =>
          new THREE.BoxGeometry(ANTENNA_WIDTH, b.height * ANTENNA_HEIGHT, ANTENNA_WIDTH).translate(
            b.x,
            b.height * (1 + CROWN_HEIGHT + ANTENNA_HEIGHT / 2),
            b.z,
          ),
        ),
      ),
      new THREE.MeshBasicMaterial({ color: 0x0a0c14 }),
    ),
  );
  const beaconColors = new Float32Array(towers.length * 3);
  const beaconColor = new THREE.BufferAttribute(beaconColors, 3);
  const beaconPhases = towers.map(() => random());
  const beaconGeometry = new THREE.BufferGeometry();
  beaconGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      towers.flatMap((b) => [b.x, antennaTop(b) + 1, b.z]),
      3,
    ),
  );
  beaconGeometry.setAttribute('color', beaconColor);
  const beacons = new THREE.Points(
    beaconGeometry,
    new THREE.PointsMaterial({
      size: BEACON_SIZE,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beacons.frustumCulled = false;
  group.add(beacons);
  const lightBeacons = () => {
    towers.forEach((b, i) => {
      const level = beaconLevel(time.value, beaconPhases[i]!) * blockLit(darkness.value, b.turn);
      beaconColors[i * 3] = BEACON_COLOR.r * level;
      beaconColors[i * 3 + 1] = BEACON_COLOR.g * level;
      beaconColors[i * 3 + 2] = BEACON_COLOR.b * level;
    });
    beaconColor.needsUpdate = true;
  };

  // Lamps along every street, between the rows and between the columns of blocks.
  const lampPositions: number[] = [];
  const lampTurns: number[] = [];
  const lampPhases: number[] = [];
  const extent = (ROWS / 2) * BLOCK;
  const addLamp = (x: number, z: number, row: number, column: number) => {
    lampPositions.push(x, LAMP_HEIGHT, z);
    lampTurns.push(blockTurn(row, column));
    lampPhases.push(random());
  };
  for (let column = 0; column < COLUMNS - 1; column++) {
    const x = (column + 0.5 - COLUMNS / 2) * BLOCK;
    for (let z = -extent; z <= extent; z += LAMP_STEP) {
      addLamp(x, z, Math.floor(z / BLOCK + ROWS / 2), column);
    }
  }
  for (let row = 0; row < ROWS - 1; row++) {
    const z = (row + 0.5 - ROWS / 2) * BLOCK;
    for (let x = -extent; x <= extent; x += LAMP_STEP) {
      addLamp(x, z, row, Math.floor(x / BLOCK + COLUMNS / 2));
    }
  }
  const lampGeometry = new THREE.BufferGeometry();
  lampGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lampPositions, 3));
  lampGeometry.setAttribute('turn', new THREE.Float32BufferAttribute(lampTurns, 1));
  lampGeometry.setAttribute('phase', new THREE.Float32BufferAttribute(lampPhases, 1));
  const lamps = new THREE.Points(
    lampGeometry,
    new THREE.ShaderMaterial({
      uniforms: { darkness, time, projection: { value: LAMP_PROJECTION } },
      vertexShader: LAMP_VERTEX,
      fragmentShader: LAMP_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lamps.frustumCulled = false;
  group.add(lamps);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { darkness, fogColor },
      vertexShader: GROUND_VERTEX,
      fragmentShader: GROUND_FRAGMENT,
    }),
  );
  group.add(ground);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { night },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  group.add(sky);

  // The stars, which the glow of the city hides until the blackout.
  const starPositions: number[] = [];
  const direction = new THREE.Vector3();
  while (starPositions.length < STAR_COUNT * 3) {
    direction.randomDirection();
    if (direction.y < STAR_HORIZON) continue;
    direction.multiplyScalar(STAR_DISTANCE);
    starPositions.push(direction.x, direction.y, direction.z);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  group.add(stars);

  // The color of the sky at the horizon, into which the far side of the city fades.
  const duskFog = new THREE.Color(0.95, 0.46, 0.26);
  const nightFog = new THREE.Color(0.11, 0.05, 0.07);

  return {
    group,
    setDarkness(value) {
      darkness.value = value;
      night.value = value;
      fogColor.value.copy(duskFog).lerp(nightFog, value);
      starMaterial.opacity = starsOut(value);
      lightBeacons();
    },
    setSky(value, starLevel) {
      night.value = value;
      fogColor.value.copy(duskFog).lerp(nightFog, value);
      starMaterial.opacity = starLevel;
    },
    update(seconds) {
      time.value += seconds;
      lightBeacons();
    },
  };
}
