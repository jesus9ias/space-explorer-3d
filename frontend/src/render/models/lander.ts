import * as THREE from 'three';
import { flatMaterial } from './materials';

export interface LanderModel {
  group: THREE.Group;
  glowMaterial: THREE.MeshStandardMaterial;
  flame: THREE.Mesh;
  light: THREE.PointLight;
}

/** A four-legged descent vehicle, with its footpads at y = 0 (spec 9.1). */
export function createLanderModel(): LanderModel {
  const group = new THREE.Group();
  const metal = flatMaterial(0xa8acb0, { metalness: 0.5, roughness: 0.55 });
  const gold = flatMaterial(0xc9a24a, { metalness: 0.6, roughness: 0.45 });
  const dark = flatMaterial(0x24346e, { metalness: 0.5, roughness: 0.3 });

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const up = new THREE.Vector3(0, 1, 0);
  const strut = (a: number[], b: number[], radius = 0.035) => {
    const from = new THREE.Vector3(a[0], a[1], a[2]);
    const to = new THREE.Vector3(b[0], b[1], b[2]);
    const mesh = add(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 6), metal);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(up, to.sub(from).normalize());
  };

  // Descent stage: a gold deck over four spherical tanks, with the legs and footpads.
  add(new THREE.CylinderGeometry(0.65, 0.65, 0.4, 8), gold, 0, 0.8, 0);
  const tank = new THREE.SphereGeometry(0.26, 10, 8);
  const footpad = new THREE.CylinderGeometry(0.22, 0.25, 0.06, 10);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      add(tank, metal, x * 0.34, 0.5, z * 0.34);
      const foot = [x * 1.15, 0.06, z * 1.15];
      strut([x * 0.5, 0.95, z * 0.5], foot, 0.045);
      strut([x * 0.45, 0.6, z * 0.45], foot);
      add(footpad, metal, x * 1.15, 0.03, z * 1.15);
    }
  }

  // Ascent stage: a cabin ringed by upright tanks.
  add(new THREE.CylinderGeometry(0.38, 0.42, 0.65, 10), metal, 0, 1.32, 0);
  add(new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), metal, 0, 1.64, 0);
  const sideTank = new THREE.CapsuleGeometry(0.17, 0.4, 4, 10);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) add(sideTank, metal, x * 0.42, 1.34, z * 0.42);
  }

  // Hatch, solar panel, dish and ladder.
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12).rotateX(Math.PI / 2), gold, 0, 1.3, 0.42);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateX(Math.PI / 2), dark, 0, 1.3, 0.43);
  add(new THREE.BoxGeometry(0.05, 0.75, 0.65), dark, 0.88, 1.35, 0);
  strut([0.55, 1.35, 0], [0.86, 1.35, 0]);
  strut([-0.12, 1.98, 0], [-0.12, 2.22, 0], 0.02);
  add(
    new THREE.ConeGeometry(0.22, 0.1, 10, 1, true),
    flatMaterial(0xdddddd, { side: THREE.DoubleSide }),
    -0.12,
    2.24,
    0,
  );
  const top = [-0.42, 0.98, 0.5] as const;
  const bottom = [-0.72, 0.08, 0.92] as const;
  for (const side of [-0.1, 0.1]) {
    strut([top[0] + side, top[1], top[2]], [bottom[0] + side, bottom[1], bottom[2]], 0.015);
  }
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    const x = top[0] + (bottom[0] - top[0]) * k;
    const y = top[1] + (bottom[1] - top[1]) * k;
    const z = top[2] + (bottom[2] - top[2]) * k;
    strut([x - 0.1, y, z], [x + 0.1, y, z], 0.012);
  }

  // Main engine: a nozzle, a hot throat and a flame that share a color.
  add(
    new THREE.CylinderGeometry(0.1, 0.24, 0.32, 10, 1, true),
    flatMaterial(0x55585c, { side: THREE.DoubleSide }),
    0,
    0.46,
    0,
  );
  const glowMaterial = new THREE.MeshStandardMaterial({
    color: 0xff8800,
    emissive: 0xff6600,
    emissiveIntensity: 2,
  });
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), glowMaterial, 0, 0.36, 0);
  const flame = add(
    new THREE.ConeGeometry(0.2, 1, 8).rotateX(Math.PI).translate(0, -0.5, 0),
    glowMaterial,
    0,
    0.32,
    0,
  );
  const light = new THREE.PointLight(0xff8833, 4, 10, 1.5);
  light.position.set(0, 0.1, 0);
  group.add(light);

  return { group, glowMaterial, flame, light };
}
