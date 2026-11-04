import * as THREE from 'three';
import { mineralByKind, type MineralShape } from '../../content/minerals';
import type { MineralKind } from '../../content/types';
import type { CrystalModel } from './markers';

type Add = (geometry: THREE.BufferGeometry, x?: number, y?: number, z?: number) => THREE.Mesh;

/** Every shape stays within about 1.5 m of its center, resting on the ground below it. */
const BUILDERS: Record<MineralShape, (add: Add) => void> = {
  'hex-prisms'(add) {
    add(new THREE.CylinderGeometry(0.28, 0.32, 2, 6), 0, 0.2, 0);
    add(new THREE.CylinderGeometry(0.2, 0.24, 1.4, 6), 0.46, -0.1, 0.1).rotation.z = -0.2;
    add(new THREE.CylinderGeometry(0.22, 0.26, 1.6, 6), -0.42, 0, -0.14).rotation.z = 0.18;
    add(new THREE.CylinderGeometry(0.16, 0.2, 1, 6), 0.08, -0.3, 0.44).rotation.x = 0.25;
  },
  'rough-cubes'(add) {
    const base = add(new THREE.BoxGeometry(1.1, 0.7, 1), 0, -0.45, 0);
    base.rotation.y = 0.4;
    const middle = add(new THREE.BoxGeometry(0.8, 0.6, 0.75), 0.08, 0.15, -0.04);
    middle.rotation.set(0.1, 1, 0.08);
    const top = add(new THREE.BoxGeometry(0.5, 0.45, 0.5), -0.06, 0.65, 0.04);
    top.rotation.set(-0.15, 0.3, 0.2);
  },
  octahedron(add) {
    add(new THREE.OctahedronGeometry(0.7)).scale.y = 2.2;
  },
  discs(add) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const disc = add(
        new THREE.CylinderGeometry(0.62, 0.62, 0.07, 14),
        Math.cos(angle) * 0.34,
        0.05,
        Math.sin(angle) * 0.34,
      );
      disc.rotation.set(Math.sin(angle) * 0.9, 0, -Math.cos(angle) * 0.9);
    }
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 12), 0, 0.3, 0);
  },
  spikes(add) {
    const spike = new THREE.TetrahedronGeometry(0.6);
    add(spike, 0, 0.2, 0).scale.set(0.8, 2.4, 0.8);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.5;
      const mesh = add(spike, Math.cos(angle) * 0.55, -0.3, Math.sin(angle) * 0.55);
      mesh.scale.set(0.5, 1.5, 0.5);
      mesh.rotation.set(Math.sin(angle) * 0.6, angle, -Math.cos(angle) * 0.6);
    }
  },
  pearls(add) {
    const pearl = (radius: number) => new THREE.SphereGeometry(radius, 18, 14);
    add(pearl(0.55), 0, 0.15, 0);
    add(pearl(0.36), 0.55, -0.25, 0.15);
    add(pearl(0.42), -0.5, -0.2, -0.2);
    add(pearl(0.3), 0.05, -0.35, 0.55);
    add(pearl(0.26), 0.1, 0.7, -0.15);
  },
  geode(add) {
    // Two halves of a shell held apart, with the bright core showing through the crack.
    const shell = new THREE.DodecahedronGeometry(0.85);
    const left = add(shell, -0.22, 0, 0);
    left.scale.set(0.62, 1, 1);
    left.rotation.z = 0.14;
    const right = add(shell, 0.42, -0.05, 0);
    right.scale.set(0.42, 0.92, 0.92);
    right.rotation.z = -0.2;
    add(new THREE.IcosahedronGeometry(0.42), 0.14, 0, 0);
  },
  thorns(add) {
    const thorn = new THREE.ConeGeometry(0.16, 1.5, 6);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const lean = 0.2 + (i % 3) * 0.2;
      const mesh = add(thorn, Math.cos(angle) * 0.3, (i % 2) * 0.2, Math.sin(angle) * 0.3);
      // Each thorn turns further around the stem, so that they read as twisted.
      mesh.rotation.set(Math.sin(angle) * lean, angle * 2, -Math.cos(angle) * lean);
    }
  },
  'prism-fan'(add) {
    const prism = new THREE.CylinderGeometry(0.09, 0.09, 2.2, 4);
    for (let i = -3; i <= 3; i++) {
      const angle = i * 0.26;
      const mesh = add(prism, Math.sin(angle) * 0.9, Math.cos(angle) * 0.9 - 0.8, 0);
      mesh.rotation.z = -angle;
    }
  },
  shards(add) {
    // A forked bolt: a zigzag trunk, and a branch off its middle.
    const shard = (length: number) => new THREE.BoxGeometry(0.2, length, 0.1);
    add(shard(1), 0.2, 0.7, 0).rotation.z = -0.5;
    add(shard(0.9), 0.05, 0, 0).rotation.z = 0.55;
    add(shard(0.8), 0.2, -0.65, 0).rotation.z = -0.45;
    add(shard(0.8), -0.45, -0.45, 0).rotation.z = -0.7;
  },
  rings(add) {
    const ring = new THREE.TorusGeometry(0.55, 0.11, 8, 22);
    add(ring, -0.32, 0, 0);
    add(ring, 0.32, 0, 0).rotation.y = Math.PI / 2;
    add(ring, 0, 0.45, 0).rotation.x = Math.PI / 2;
  },
  icosahedron(add) {
    add(new THREE.IcosahedronGeometry(1.15));
  },
};

/** A mineral with the shape and color of its kind, so that color is never the only clue (spec 7.10). */
export function createMineralModel(kind: MineralKind): CrystalModel {
  const { shape, color } = mineralByKind(kind);
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.7,
    flatShading: shape !== 'pearls',
    roughness: shape === 'pearls' ? 0.25 : 0.6,
  });
  const shapes: THREE.Mesh[] = [];
  BUILDERS[shape]((geometry, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    shapes.push(mesh);
    return mesh;
  });
  // The light stays in the scene at zero, because adding one would recompile the materials.
  const light = new THREE.PointLight(color, 0, 30, 1.2);
  light.position.y = 1;
  group.add(light);
  return { group, shapes, light };
}
