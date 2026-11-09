import * as THREE from 'three';

export interface CityModel {
  group: THREE.Group;
  /** From fully lit, 0, to dark, 1. */
  setDarkness(darkness: number): void;
  update(seconds: number): void;
}

const ROWS = 34;
const COLUMNS = 34;
const BLOCK = 26;
const CITY_RADIUS = 340;
const SKY_RADIUS = 1400;
const GROUND_SIZE = 4000;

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

const GROUND_FRAGMENT = `
  uniform vec3 fogColor;
  varying vec3 vWorld;
  void main() {
    float away = length(vWorld.xz);
    float haze = smoothstep(420.0, 1350.0, away);
    gl_FragColor = vec4(mix(vec3(0.024, 0.027, 0.047), fogColor, haze), 1.0);
  }`;

const SKY_FRAGMENT = `
  uniform float darkness;
  varying vec3 vDirection;

  void main() {
    float up = max(0.0, normalize(vDirection).y);
    vec3 dusk = mix(vec3(0.95, 0.46, 0.26), vec3(0.14, 0.13, 0.36), pow(up, 0.45));
    vec3 night = mix(vec3(0.11, 0.05, 0.07), vec3(0.012, 0.015, 0.04), pow(up, 0.4));
    gl_FragColor = vec4(mix(dusk, night, darkness), 1.0);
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

export function createCityModel(): CityModel {
  const group = new THREE.Group();
  const random = sequence(4242);
  const darkness = { value: 0 };
  const time = { value: 0 };
  const fogColor = { value: new THREE.Color() };

  const count = ROWS * COLUMNS;
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const seeds = new Float32Array(count);
  const buildings = new THREE.InstancedMesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { darkness, time, fogColor },
      vertexShader: BUILDING_VERTEX,
      fragmentShader: BUILDING_FRAGMENT,
    }),
    count,
  );

  const matrix = new THREE.Matrix4();
  let index = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const x = (column - COLUMNS / 2) * BLOCK + (random() - 0.5) * 6;
      const z = (row - ROWS / 2) * BLOCK + (random() - 0.5) * 6;
      const width = 11 + random() * 11;
      const depth = 11 + random() * 11;
      matrix.makeScale(width, heightAt(x, z, random), depth);
      matrix.setPosition(x, 0, z);
      buildings.setMatrixAt(index, matrix);
      // Neighbouring blocks share their moment of going dark, more or less.
      seeds[index] = ((Math.floor(row / 5) * 7 + Math.floor(column / 5) * 13) % 11) / 11;
      index++;
    }
  }
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
  buildings.frustumCulled = false;
  group.add(buildings);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { fogColor },
      vertexShader: GROUND_VERTEX,
      fragmentShader: GROUND_FRAGMENT,
    }),
  );
  group.add(ground);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { darkness },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  group.add(sky);

  // The color of the sky at the horizon, into which the far side of the city fades.
  const duskFog = new THREE.Color(0.95, 0.46, 0.26);
  const nightFog = new THREE.Color(0.11, 0.05, 0.07);

  return {
    group,
    setDarkness(value) {
      darkness.value = value;
      fogColor.value.copy(duskFog).lerp(nightFog, value);
    },
    update(seconds) {
      time.value += seconds;
    },
  };
}
