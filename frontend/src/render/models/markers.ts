import * as THREE from 'three';
import { RENDER_ORDER } from '../frame';

/** Transparent overlays draw after the terrain and water, which are transparent too (spec 9.3). */
function overlay(mesh: THREE.Mesh): THREE.Mesh {
  mesh.renderOrder = RENDER_ORDER.overlay;
  mesh.visible = false;
  return mesh;
}

export interface CrystalModel {
  group: THREE.Group;
  shapes: THREE.Mesh[];
}

/** Stage 4 replaces this with one shape per mineral kind (spec 7.10). */
export function createCrystalModel(color: number, emissive: number): CrystalModel {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 1.5,
    flatShading: true,
  });
  const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), material);
  main.scale.y = 2;
  const small = main.clone();
  small.scale.set(0.5, 1, 0.5);
  small.position.set(0.6, -0.4, 0.2);
  small.rotation.z = -0.5;
  const smaller = main.clone();
  smaller.scale.set(0.4, 0.8, 0.4);
  smaller.position.set(-0.5, -0.5, -0.2);
  smaller.rotation.z = 0.6;
  group.add(main, small, smaller);
  return { group, shapes: [main, small, smaller] };
}

export function createRadarRing(): THREE.Mesh {
  return overlay(
    new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x66ffff,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
}

export function createBeacon(color: THREE.ColorRepresentation = 0x66ffff): THREE.Mesh {
  return overlay(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 60, 10),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    ),
  );
}

export function createLaserBeam(): THREE.Mesh {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3322 }),
  );
  beam.visible = false;
  return beam;
}

export function createLandingShadow(): THREE.Mesh {
  return overlay(
    new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    ),
  );
}

export interface Fireball {
  group: THREE.Group;
  /** `scale` sizes the fireball to what exploded: 1 is the lander's. */
  start(x: number, y: number, z: number, scale?: number): void;
  update(seconds: number, progress: number): void;
  hide(): void;
}

const PUFFS = 18;

/** Expanding, fading puffs (spec 5.6). */
export function createFireball(reducedFlash = false): Fireball {
  const group = new THREE.Group();
  group.visible = false;
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const colors = reducedFlash ? [0x8a4a20, 0x5a3018, 0x2e2420] : [0xffe9a0, 0xff9933, 0xff4411];
  const materials = colors.map(
    (color) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: reducedFlash ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
  );
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const mesh = new THREE.Mesh(geometry, materials[i % materials.length]);
    mesh.renderOrder = RENDER_ORDER.overlay;
    group.add(mesh);
    return { mesh, direction: new THREE.Vector3(), speed: 0, size: 0 };
  });

  return {
    group,
    start(x, y, z, scale = 1) {
      group.position.set(x, y, z);
      group.scale.setScalar(scale);
      group.visible = true;
      for (const puff of puffs) {
        puff.direction.randomDirection();
        puff.speed = 1 + Math.random() * 4;
        puff.size = 0.35 + Math.random() * 0.65;
        puff.mesh.position.set(0, 0, 0);
      }
    },
    update(seconds, progress) {
      for (const puff of puffs) {
        puff.mesh.position.addScaledVector(
          puff.direction,
          puff.speed * seconds * Math.max(0, 1 - progress),
        );
        puff.mesh.scale.setScalar(puff.size * (0.4 + Math.min(1, progress * 3) * 1.8));
      }
      const fade = Math.max(0, 1 - progress * 1.4);
      materials.forEach((material) => {
        material.opacity = fade;
      });
      if (fade <= 0) group.visible = false;
    },
    hide() {
      group.visible = false;
    },
  };
}
