import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { flatMaterial } from './materials';

const ASTEROID_DETAIL = 8;

/** Smooth, lumpy asteroids, darker in the hollows (spec 9.1). */
export function createAsteroidGeometries(count: number): THREE.BufferGeometry[] {
  const noise = createNoise3D();
  const low = new THREE.Color(0x4a4038);
  const high = new THREE.Color(0xa8947e);
  const tint = new THREE.Color();
  const point = new THREE.Vector3();

  return Array.from({ length: count }, (_, k) => {
    const sphere = new THREE.IcosahedronGeometry(1, ASTEROID_DETAIL);
    sphere.deleteAttribute('normal');
    sphere.deleteAttribute('uv');
    const geometry = mergeVertices(sphere, 1e-4);
    sphere.dispose();
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const lump = noise(point.x * 1.2 + k * 10, point.y * 1.2, point.z * 1.2);
      const bump = noise(point.x * 4 + k * 10, point.y * 4, point.z * 4);
      tint.copy(low).lerp(high, 0.55 + 0.6 * (lump * 0.4 + bump * 0.6));
      colors.set([tint.r, tint.g, tint.b], i * 3);
      point.multiplyScalar(1 + 0.32 * lump + 0.07 * bump);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  });
}

/** A pirate ship that faces +Z, in one of two shapes. */
export function createPirateModel(kind: number): THREE.Group {
  const group = new THREE.Group();
  const red = flatMaterial(0xcc2222, { emissive: 0x440000, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xff3333,
    emissive: 0xff0000,
    emissiveIntensity: 2,
  });
  if (kind === 0) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.5, 14), red);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      glow,
    );
    dome.position.y = 0.25;
    group.add(disc, dome);
  } else {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 6), red);
    body.rotation.x = Math.PI / 2;
    const fins = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.15, 1), red);
    fins.position.z = -1.2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), glow);
    eye.position.set(0, 0.4, 0.6);
    group.add(body, fins, eye);
  }
  return group;
}
