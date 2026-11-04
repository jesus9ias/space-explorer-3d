import * as THREE from 'three';
import { flatMaterial } from './materials';

/** A rounded rocket with a porthole, side pods and tail fins, like the intro's art (spec 9.1). */
export function createMothershipModel(): THREE.Group {
  const group = new THREE.Group();
  const hull = flatMaterial(0xd8dde6, { metalness: 0.3 });
  const trim = flatMaterial(0xc8483c, { metalness: 0.3 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0x66ccff,
    emissive: 0x3399ff,
    emissiveIntensity: 2,
  });

  // Points along -Z, the direction of travel.
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 4.2, 6, 14), hull);
  body.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.9, 14), trim);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.3;
  group.add(body, nose);

  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 8, 18), trim);
  frame.position.set(0, 1.26, -1);
  frame.rotation.x = Math.PI / 2 - 0.25;
  const porthole = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), glow);
  porthole.scale.y = 0.3;
  porthole.position.set(0, 1.24, -1);
  group.add(frame, porthole);

  const pod = new THREE.CapsuleGeometry(0.5, 1.8, 4, 10);
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(pod, trim);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(side * 2, -0.2, 1);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1, 0.15, 0.8), hull);
    strut.position.set(side * 1.3, -0.1, 1);
    group.add(mesh, strut);
  }

  const fin = new THREE.BoxGeometry(0.2, 1.6, 1.4);
  for (const angle of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const mesh = new THREE.Mesh(fin, trim);
    mesh.position.set(Math.sin(angle) * 1.7, Math.cos(angle) * 1.7, 2.6);
    mesh.rotation.z = -angle;
    group.add(mesh);
  }

  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.3, 12), glow);
  engine.rotation.x = Math.PI / 2;
  engine.position.z = 3.6;
  group.add(engine);
  return group;
}
