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
  // Region II, spec 18.9
  'blade-ring'(add) {
    // Curved black blades standing in a ring, leaning outward.
    const blade = new THREE.TorusGeometry(0.7, 0.07, 4, 10, Math.PI * 0.6);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const mesh = add(blade, Math.cos(angle) * 0.45, -0.3, Math.sin(angle) * 0.45);
      mesh.rotation.set(0, -angle, 0.3);
    }
  },
  cones(add) {
    const cone = new THREE.ConeGeometry(0.32, 1.3, 10);
    add(cone, 0, 0.15, 0).scale.y = 1.4;
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.3;
      const mesh = add(cone, Math.cos(angle) * 0.5, -0.35, Math.sin(angle) * 0.5);
      mesh.rotation.set(Math.sin(angle) * 0.35, 0, -Math.cos(angle) * 0.35);
      mesh.scale.setScalar(0.7);
    }
  },
  dumbbell(add) {
    add(new THREE.SphereGeometry(0.45, 14, 10), 0, 0.75, 0);
    add(new THREE.SphereGeometry(0.45, 14, 10), 0, -0.55, 0);
    add(new THREE.CylinderGeometry(0.1, 0.1, 1.3, 8), 0, 0.1, 0);
  },
  'spiral-shell'(add) {
    // Spheres that shrink as they climb a spiral, like a shell.
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const angle = t * Math.PI * 3;
      const radius = 0.6 * (1 - t) + 0.08;
      add(
        new THREE.SphereGeometry(0.42 * (1 - t * 0.7), 12, 8),
        Math.cos(angle) * radius,
        -0.5 + t * 1.5,
        Math.sin(angle) * radius,
      );
    }
  },
  bubbles(add) {
    const bubble = (radius: number) => new THREE.IcosahedronGeometry(radius, 1);
    add(bubble(0.5), 0, 0, 0);
    add(bubble(0.32), 0.5, 0.35, 0.1);
    add(bubble(0.28), -0.45, 0.4, -0.15);
    add(bubble(0.36), -0.2, -0.45, 0.4);
    add(bubble(0.22), 0.25, 0.85, -0.25);
    add(bubble(0.24), 0.45, -0.4, -0.35);
  },
  'glass-tubes'(add) {
    // A trunk that forks twice, like glass fused by lightning.
    const tube = (length: number) => new THREE.CylinderGeometry(0.11, 0.14, length, 7, 1, true);
    add(tube(1.4), 0, -0.2, 0);
    add(tube(0.9), 0.3, 0.75, 0).rotation.z = -0.6;
    add(tube(0.8), -0.28, 0.7, 0.1).rotation.z = 0.55;
    add(tube(0.6), -0.32, -0.1, -0.2).rotation.set(0.5, 0, 0.9);
  },
  star(add) {
    // A flat six-pointed star, standing up.
    const point = new THREE.ConeGeometry(0.22, 0.8, 4);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const mesh = add(point, Math.cos(angle) * 0.5, Math.sin(angle) * 0.5, 0);
      mesh.rotation.z = angle - Math.PI / 2;
      mesh.scale.z = 0.35;
    }
    add(new THREE.CylinderGeometry(0.35, 0.35, 0.16, 6), 0, 0, 0).rotation.x = Math.PI / 2;
  },
  'nested-cubes'(add) {
    // Only the edges of the outer cube, so that the turned inner cube shows through.
    const half = 0.7;
    const edge = new THREE.BoxGeometry(0.1, half * 2, 0.1);
    for (const a of [-half, half]) {
      for (const b of [-half, half]) {
        add(edge, a, 0, b);
        add(edge, a, b, 0).rotation.x = Math.PI / 2;
        add(edge, 0, a, b).rotation.z = Math.PI / 2;
      }
    }
    add(new THREE.BoxGeometry(0.75, 0.75, 0.75)).rotation.set(0.6, 0.8, 0.3);
  },
  'torus-knot'(add) {
    add(new THREE.TorusKnotGeometry(0.6, 0.16, 64, 8));
  },
  'cinder-sphere'(add) {
    // A hollow sphere of rough lumps, with gaps between them.
    const lump = new THREE.DodecahedronGeometry(0.28);
    for (let i = 0; i < 14; i++) {
      const y = 1 - (i / 13) * 2;
      const ring = Math.sqrt(1 - y * y);
      const angle = i * 2.4;
      add(lump, Math.cos(angle) * ring * 0.8, y * 0.8, Math.sin(angle) * ring * 0.8);
    }
  },
  gear(add) {
    add(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 20), 0, 0, 0).rotation.x = Math.PI / 2;
    const tooth = new THREE.BoxGeometry(0.22, 0.3, 0.25);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const mesh = add(tooth, Math.cos(angle) * 0.88, Math.sin(angle) * 0.88, 0);
      mesh.rotation.z = angle;
    }
  },
  'spiked-cradle'(add) {
    add(new THREE.SphereGeometry(0.5, 18, 14), 0, 0.25, 0);
    const spike = new THREE.ConeGeometry(0.12, 1.1, 5);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const mesh = add(spike, Math.cos(angle) * 0.62, -0.1, Math.sin(angle) * 0.62);
      mesh.rotation.set(Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5);
    }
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
  return { group, shapes };
}
