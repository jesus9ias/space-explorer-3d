import * as THREE from 'three';
import type { CinematicShot, WorldLook } from '../../content/cinematics';
import { levelById } from '../../content/levels';
import type { LevelConfig } from '../../content/types';

/** What a set needs to draw one moment of a shot. */
export interface ShotMoment {
  shot: CinematicShot;
  /** From the start of the shot, 0, to its end, 1. */
  progress: number;
  /** Seconds since the last picture, for what keeps turning after a shot has ended. */
  seconds: number;
  camera: THREE.PerspectiveCamera;
}

/** A place where shots happen. It may give back a flash, from 0 to 1, for the picture on top. */
export interface CinematicSet {
  scene: THREE.Scene;
  near: number;
  far: number;
  draw(moment: ShotMoment): number | void;
}

const STAR_COUNT = 3000;
const STAR_DISTANCE = 15000;

export function addStars(scene: THREE.Scene, far = STAR_DISTANCE): THREE.Points {
  const positions = new Float32Array(STAR_COUNT * 3);
  const direction = new THREE.Vector3();
  for (let i = 0; i < STAR_COUNT; i++) {
    direction.randomDirection().multiplyScalar(far);
    positions.set([direction.x, direction.y, direction.z], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false }),
  );
  stars.frustumCulled = false;
  scene.add(stars);
  return stars;
}

export function addLights(scene: THREE.Scene, sunColor = 0xfff4e0, sunLevel = 2.4): void {
  scene.add(new THREE.HemisphereLight(0x9fb4d8, 0x20242e, 0.75));
  const sun = new THREE.DirectionalLight(sunColor, sunLevel);
  sun.position.set(-0.7, 0.75, 0.55);
  scene.add(sun);
}

export function aim(
  camera: THREE.PerspectiveCamera,
  at: readonly [number, number, number],
  look: readonly [number, number, number],
): void {
  camera.position.set(at[0], at[1], at[2]);
  camera.lookAt(look[0], look[1], look[2]);
}

/** Mixes two points of the same kind, with a progress that the caller has already shaped. */
export const between = (
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  k: number,
): [number, number, number] => [
  from[0] + (to[0] - from[0]) * k,
  from[1] + (to[1] - from[1]) * k,
  from[2] + (to[2] - from[2]) * k,
];

export function worldFrom(look: WorldLook): LevelConfig {
  return {
    ...levelById(look.baseLevelId),
    seed: look.seed,
    seaLevel: look.seaLevel,
    palette: look.palette,
    atmosphere: look.atmosphere,
  };
}
