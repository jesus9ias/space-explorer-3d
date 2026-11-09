import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { planetHeight } from '../../core/terrain/terrain';
import { smoothstep } from '../calc/camera';
import { lightLevel } from '../calc/cinematic';
import { createPlanetModel } from '../models/planet';
import { addStars, aim, between, type CinematicSet } from './set';

const CANDIDATES = 6000;
const MAX_LIGHTS = 1400;
/** Only the side away from the sun shows its lights. */
const NIGHT_FROM = -0.08;
/** Lights come on region by region, and a little apart within each region. */
const REGIONS = 7;
const REGION_SHARE = 0.75;
const LIGHT_LIFT = 3;
const LIGHT_SIZE = 2.2;
const LIGHT_COLOR = new THREE.Color(0xffc56b);
const EARTH_SPIN = 0.004;

/** A repeatable number from 0 to 1 for a region of the sphere. */
function regionTurn(direction: THREE.Vector3): number {
  const x = Math.floor((direction.x + 1) * REGIONS);
  const y = Math.floor((direction.y + 1) * REGIONS);
  const z = Math.floor((direction.z + 1) * REGIONS);
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Earth from space, with its sun to one side, as the lights of its cities come back on. */
export function createEarthSet(earth: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  scene.add(new THREE.HemisphereLight(0x5a6c90, 0x05070c, 0.12));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.6);
  sun.position.set(1, 0.25, 0.1);
  scene.add(sun);

  const planet = createPlanetModel(earth, planetDetail);
  scene.add(planet.group);

  // The lights stand on land on the night side, so they turn with the planet.
  const positions: number[] = [];
  const thresholds: number[] = [];
  const direction = new THREE.Vector3();
  for (let i = 0; i < CANDIDATES && thresholds.length < MAX_LIGHTS; i++) {
    direction.randomDirection();
    if (direction.x > NIGHT_FROM) continue;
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
  const lights = new THREE.Points(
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
  planet.group.add(lights);

  const { radius } = earth;
  return {
    scene,
    near: 1,
    far: 30000,
    draw({ progress, seconds, camera }) {
      planet.group.rotateY(seconds * EARTH_SPIN);
      thresholds.forEach((threshold, i) => {
        const level = lightLevel(progress, threshold);
        colors[i * 3] = LIGHT_COLOR.r * level;
        colors[i * 3 + 1] = LIGHT_COLOR.g * level;
        colors[i * 3 + 2] = LIGHT_COLOR.b * level;
      });
      colorAttribute.needsUpdate = true;
      // Over the night side, with the edge of the day at the right of the picture.
      aim(
        camera,
        between(
          [-radius * 1.5, radius * 0.55, radius * 2.1],
          [-radius * 1.25, radius * 0.4, radius * 1.85],
          smoothstep(progress, 0, 1),
        ),
        [-radius * 0.25, 0, 0],
      );
    },
  };
}
