import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { groundY } from '../../core/terrain/terrain';
import type { Frame, View } from '../frame';

const BLAST_COLOR = 0xffaa55;
/** A part rests this far above the ground, as the lander's debris does. */
const REST_LIFT = 0.1;
const MAX_SPIN = 8;

/**
 * One light for every explosion of a fight (D-69). It is always in the scene, at 0 when idle,
 * so that a death never changes the number of lights and compiles a shader mid-fight.
 */
export interface BlastLight extends View {
  flash(at: THREE.Vector3, intensity: number, range: number, seconds: number): void;
}

export function createBlastLight(scene: THREE.Scene): BlastLight {
  const light = new THREE.PointLight(BLAST_COLOR, 0, 1);
  scene.add(light);
  let peak = 0;
  let duration = 1;
  let left = 0;
  return {
    flash(at, intensity, range, seconds) {
      light.position.copy(at);
      light.distance = range;
      peak = intensity;
      duration = seconds;
      left = seconds;
    },
    update({ seconds }) {
      left = Math.max(0, left - seconds);
      light.intensity = peak * (left / duration);
    },
    reset() {
      left = 0;
      light.intensity = 0;
    },
  };
}

interface Piece {
  part: THREE.Object3D;
  parent: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  age: number;
  resting: boolean;
}

/** A model's parts flying apart and resting on the ground, as the lander's do (spec 5.6). */
export interface Wreck {
  burst(center: THREE.Vector3, speed: number): void;
  update(frame: Frame): void;
  reset(): void;
}

/**
 * The parts move into `wreckage`, a group at the world's origin, so that they fly in world
 * units whatever the scale of the model they came from. A part still in the air after
 * `airSeconds` is gone.
 */
export function createWreck(
  level: LevelConfig,
  parts: readonly THREE.Object3D[],
  wreckage: THREE.Group,
  airSeconds: number,
): Wreck {
  const pieces: Piece[] = parts.map((part) => ({
    part,
    parent: part.parent!,
    position: part.position.clone(),
    quaternion: part.quaternion.clone(),
    scale: part.scale.clone(),
    velocity: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    age: 0,
    resting: true,
  }));
  const random = (min: number, max: number) => min + Math.random() * (max - min);
  const at = new THREE.Vector3();
  let flying = false;

  return {
    burst(center, speed) {
      wreckage.updateWorldMatrix(true, false);
      for (const piece of pieces) {
        piece.parent.updateWorldMatrix(true, false);
        wreckage.attach(piece.part);
        piece.part.getWorldPosition(at);
        piece.velocity.copy(at).sub(center);
        if (piece.velocity.lengthSq() < 0.01) piece.velocity.randomDirection();
        piece.velocity.normalize().multiplyScalar(random(speed * 0.4, speed));
        piece.velocity.y += random(0, speed * 0.5);
        piece.spin.set(
          random(-MAX_SPIN, MAX_SPIN),
          random(-MAX_SPIN, MAX_SPIN),
          random(-MAX_SPIN, MAX_SPIN),
        );
        piece.age = 0;
        piece.resting = false;
      }
      flying = true;
    },
    update({ state, seconds }) {
      if (!flying) return;
      const gravity = state.constants.BASE_GRAVITY * level.gravity;
      flying = false;
      for (const piece of pieces) {
        if (piece.resting) continue;
        const { part, velocity, spin } = piece;
        piece.age += seconds;
        if (piece.age > airSeconds) {
          part.visible = false;
          piece.resting = true;
          continue;
        }
        flying = true;
        velocity.y -= gravity * seconds;
        part.position.addScaledVector(velocity, seconds);
        part.rotation.x += spin.x * seconds;
        part.rotation.y += spin.y * seconds;
        part.rotation.z += spin.z * seconds;
        const floor = groundY(level, state.craters, part.position.x, part.position.z) + REST_LIFT;
        if (part.position.y < floor && velocity.y < 0) {
          part.position.y = floor;
          piece.resting = true;
        }
      }
    },
    reset() {
      flying = false;
      for (const piece of pieces) {
        piece.parent.add(piece.part);
        piece.part.position.copy(piece.position);
        piece.part.quaternion.copy(piece.quaternion);
        piece.part.scale.copy(piece.scale);
        piece.part.visible = true;
        piece.resting = true;
      }
    },
  };
}
