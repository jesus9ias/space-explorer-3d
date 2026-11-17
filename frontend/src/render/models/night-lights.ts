import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { planetHeight } from '../../core/terrain/terrain';

const CANDIDATES = 6000;
const MAX_LIGHTS = 1400;
/** Lights come on region by region, and a little apart within each region. */
const REGIONS = 7;
const REGION_SHARE = 0.75;
const LIGHT_LIFT = 3;
const LIGHT_SIZE = 2.2;
const LIGHT_COLOR = new THREE.Color(0xffc56b);

/** A repeatable number from 0 to 1 for a region of the sphere. */
function regionTurn(direction: THREE.Vector3): number {
  const x = Math.floor((direction.x + 1) * REGIONS);
  const y = Math.floor((direction.y + 1) * REGIONS);
  const z = Math.floor((direction.z + 1) * REGIONS);
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

export interface NightLights {
  /** Add it to the planet's group, so that the lights turn with the planet. */
  points: THREE.Points;
  /** Sets each light from its threshold, from 0 to 1, which says when its turn comes. */
  setLevels(level: (threshold: number) => number): void;
}

/** The lights of Earth's cities, on land on its night side, in the planet's own frame. */
export function createNightLights(
  earth: LevelConfig,
  isNight: (direction: THREE.Vector3) => boolean,
): NightLights {
  const positions: number[] = [];
  const thresholds: number[] = [];
  const direction = new THREE.Vector3();
  for (let i = 0; i < CANDIDATES && thresholds.length < MAX_LIGHTS; i++) {
    direction.randomDirection();
    if (!isNight(direction)) continue;
    const height = planetHeight(earth, [direction.x, direction.y, direction.z]);
    if (height <= earth.seaLevel) continue;
    const at = direction.clone().multiplyScalar(earth.radius + height * earth.amp + LIGHT_LIFT);
    positions.push(at.x, at.y, at.z);
    thresholds.push(REGION_SHARE * regionTurn(direction) + (1 - REGION_SHARE) * Math.random());
  }
  const colors = new Float32Array(thresholds.length * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const colorAttribute = new THREE.BufferAttribute(colors, 3);
  geometry.setAttribute('color', colorAttribute);
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: LIGHT_SIZE,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  return {
    points,
    setLevels(level) {
      thresholds.forEach((threshold, i) => {
        const value = level(threshold);
        colors[i * 3] = LIGHT_COLOR.r * value;
        colors[i * 3 + 1] = LIGHT_COLOR.g * value;
        colors[i * 3 + 2] = LIGHT_COLOR.b * value;
      });
      colorAttribute.needsUpdate = true;
    },
  };
}
