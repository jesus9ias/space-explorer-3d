import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AsteroidKind } from '../../content/types';
import { flatMaterial } from './materials';

interface AsteroidLook {
  /** Icosahedron detail: smooth kinds need many vertices, the faceted shard few. */
  detail: number;
  low: number;
  high: number;
  /** How far the large lumps and the small bumps push the surface out. */
  lump: number;
  bump: number;
  /** Depth of the craters pressed into the surface. 0 for none. */
  craters: number;
  /** Faceted, with no shared vertices, as hard surfaces are (spec 9.1). */
  faceted: boolean;
}

/** The look of each kind of spec 19.1. The rock is the asteroid of spec 9.1. */
const LOOKS: Record<AsteroidKind, AsteroidLook> = {
  rock: {
    detail: 8,
    low: 0x4a4038,
    high: 0xa8947e,
    lump: 0.32,
    bump: 0.07,
    craters: 0,
    faceted: false,
  },
  pebble: {
    detail: 4,
    low: 0x2c2724,
    high: 0x6f645a,
    lump: 0.45,
    bump: 0.1,
    craters: 0,
    faceted: false,
  },
  boulder: {
    detail: 8,
    low: 0x3a2818,
    high: 0x9c7752,
    lump: 0.22,
    bump: 0.05,
    craters: 0.18,
    faceted: false,
  },
  shard: {
    detail: 1,
    low: 0x7f93a8,
    high: 0xe4f0fb,
    lump: 0.25,
    bump: 0.12,
    craters: 0,
    faceted: true,
  },
};

/** How many shapes of each kind the pool cycles through. */
export const ASTEROID_SHAPES: Record<AsteroidKind, number> = {
  rock: 6,
  pebble: 4,
  boulder: 4,
  shard: 4,
};

/**
 * Lumpy asteroids of one kind, darker in the hollows (spec 9.1, 19.1). A shard is built at unit
 * length: the view stretches it along its axis.
 */
export function createAsteroidGeometries(
  count: number,
  kind: AsteroidKind = 'rock',
): THREE.BufferGeometry[] {
  const look = LOOKS[kind];
  const noise = createNoise3D();
  const low = new THREE.Color(look.low);
  const high = new THREE.Color(look.high);
  const tint = new THREE.Color();
  const point = new THREE.Vector3();

  return Array.from({ length: count }, (_, k) => {
    const sphere = new THREE.IcosahedronGeometry(1, look.detail);
    sphere.deleteAttribute('normal');
    sphere.deleteAttribute('uv');
    const geometry = look.faceted ? sphere : mergeVertices(sphere, 1e-4);
    if (!look.faceted) sphere.dispose();
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const lump = noise(point.x * 1.2 + k * 10, point.y * 1.2, point.z * 1.2);
      const bump = noise(point.x * 4 + k * 10, point.y * 4, point.z * 4);
      // A crater is where a coarse noise rises past a threshold: a dip with a darker floor.
      const crater =
        look.craters > 0
          ? Math.max(0, noise(point.x * 2.2 - k * 7, point.y * 2.2, point.z * 2.2) - 0.45)
          : 0;
      const shade = 0.55 + 0.6 * (lump * 0.4 + bump * 0.6) - crater * 2;
      tint.copy(low).lerp(high, Math.min(1, Math.max(0, shade)));
      colors.set([tint.r, tint.g, tint.b], i * 3);
      point.multiplyScalar(1 + look.lump * lump + look.bump * bump - look.craters * crater * 2);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  });
}

/** The material of a kind: smooth, or faceted for the shard. */
export function createAsteroidMaterial(kind: AsteroidKind): THREE.MeshStandardMaterial {
  return LOOKS[kind].faceted
    ? flatMaterial(0xffffff, { vertexColors: true, roughness: 0.45, metalness: 0.1 })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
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
