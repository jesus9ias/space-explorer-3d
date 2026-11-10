import * as THREE from 'three';
import type { AlienKind } from '../../content/types';

/** The Xaugork's shared look: dark purple carapace and a sickly green glow (spec 18.11). */
const CARAPACE = 0x2a1438;
const PLATE = 0x45235c;
const GLOW = 0x7dff3a;
const FIGHTER_SHEEN = 0x3c1a5c;
const FIGHTER_PLATE_SHEEN = 1.6;
const RELIC_COLOR = 0x8cff5a;
const RELIC_EMISSIVE = 0x2fbf1a;

export interface AlienModel {
  group: THREE.Group;
  /** The parts that glow brighter as a charge builds. */
  glow: THREE.MeshStandardMaterial;
}

function materials() {
  const carapace = new THREE.MeshStandardMaterial({
    color: CARAPACE,
    roughness: 0.55,
    metalness: 0.3,
    flatShading: true,
  });
  const plate = new THREE.MeshStandardMaterial({
    color: PLATE,
    roughness: 0.4,
    metalness: 0.5,
    flatShading: true,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: GLOW,
    emissive: GLOW,
    emissiveIntensity: 0.6,
    flatShading: true,
  });
  return { carapace, plate, glow };
}

type Add = (
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x?: number,
  y?: number,
  z?: number,
) => THREE.Mesh;

/** Each model is centered on the alien's center, as the simulation places it. */
const BUILDERS: Record<AlienKind, (add: Add, m: ReturnType<typeof materials>) => void> = {
  // A squat turret on three claws, with one green eye.
  sentinel(add, m) {
    add(new THREE.DodecahedronGeometry(0.9), m.carapace, 0, 0, 0).scale.set(1.2, 0.8, 1.2);
    add(new THREE.ConeGeometry(0.5, 0.9, 5), m.plate, 0, 0.75, 0);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const claw = add(
        new THREE.ConeGeometry(0.18, 1.4, 4),
        m.plate,
        Math.cos(angle) * 0.9,
        -0.9,
        Math.sin(angle) * 0.9,
      );
      claw.rotation.set(Math.sin(angle) * 0.6, 0, -Math.cos(angle) * 0.6);
    }
    add(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 6), m.plate, 0, 0.3, 0.9).rotation.x =
      Math.PI / 2;
    add(new THREE.IcosahedronGeometry(0.28), m.glow, 0, 0.3, 1.6);
  },
  // Larger, with the mineral it holds visible in a cage at its center.
  carrier(add, m) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const bar = add(
        new THREE.BoxGeometry(0.16, 2.8, 0.16),
        m.carapace,
        Math.cos(angle) * 1.25,
        0,
        Math.sin(angle) * 1.25,
      );
      bar.rotation.y = -angle;
    }
    add(new THREE.CylinderGeometry(1.5, 1.7, 0.4, 6), m.plate, 0, -1.4, 0);
    add(new THREE.ConeGeometry(1.5, 0.9, 6), m.plate, 0, 1.6, 0);
    add(new THREE.TorusGeometry(1.3, 0.08, 6, 18), m.glow, 0, 0.5, 0).rotation.x = Math.PI / 2;
  },
  // A hovering eye with two fins.
  drone(add, m) {
    add(new THREE.OctahedronGeometry(0.7), m.carapace, 0, 0, 0).scale.set(1.4, 0.7, 1);
    add(new THREE.IcosahedronGeometry(0.25), m.glow, 0, 0, 0.75);
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(1.2, 0.06, 0.6), m.plate, side * 1.1, 0.1, -0.1).rotation.z =
        side * 0.35;
    }
  },
  // A narrow, swept craft.
  interceptor(add, m) {
    add(new THREE.ConeGeometry(0.5, 2.6, 5), m.carapace, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const wing = add(new THREE.BoxGeometry(1.8, 0.08, 1), m.plate, side * 1, 0, -0.4);
      wing.rotation.y = side * 0.5;
    }
    add(new THREE.IcosahedronGeometry(0.22), m.glow, 0, 0.2, 1.1);
  },
};

export function createAlienModel(kind: AlienKind): AlienModel {
  const group = new THREE.Group();
  const m = materials();
  BUILDERS[kind]((geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }, m);
  return { group, glow: m.glow };
}

/** A fighter of the orbit: a dark dart with forward claws, its nose toward +Z (spec 18.11). */
export function createFighterModel(): AlienModel {
  const group = new THREE.Group();
  const m = materials();
  // Against black space, the carapace gives off a dim purple light of its own to be seen.
  m.carapace.emissive.setHex(FIGHTER_SHEEN);
  m.plate.emissive.setHex(FIGHTER_SHEEN);
  m.plate.emissiveIntensity = FIGHTER_PLATE_SHEEN;
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(new THREE.OctahedronGeometry(1.1), m.carapace).scale.set(1, 0.55, 1.9);
  for (const side of [-1, 1]) {
    const wing = add(new THREE.BoxGeometry(2.6, 0.1, 1.2), m.plate, side * 1.6, 0, -0.3);
    wing.rotation.set(0, side * -0.35, side * 0.25);
    const claw = add(new THREE.ConeGeometry(0.18, 1.6, 4), m.plate, side * 2.6, 0, 0.7);
    claw.rotation.x = Math.PI / 2;
  }
  add(new THREE.IcosahedronGeometry(0.5), m.glow, 0, 0.15, 1.9);
  return { group, glow: m.glow };
}

/** A bolt of a fighter: a short green streak along +Y, turned by the view. */
export function createBoltModel(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 3, 6),
    new THREE.MeshBasicMaterial({ color: GLOW }),
  );
}

/** Every relic shares one look, unlike minerals and modules: a glyph with a green glow (spec 18.11). */
export function createRelicModel(): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: RELIC_COLOR,
    emissive: RELIC_EMISSIVE,
    emissiveIntensity: 1.2,
    flatShading: true,
  });
  const frame = new THREE.MeshStandardMaterial({ color: CARAPACE, flatShading: true });
  group.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.55), material));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 4, 6), frame);
  group.add(ring);
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), frame);
  group.add(crossbar);
  return group;
}

const SHIELD_COLOR = 0x7dff3a;
const SHIELD_OPACITY = 0.18;
const SHIELD_SCALE = 1.15;
const KEY_COLOR = 0xd8f7ff;
const KEY_EMISSIVE = 0x5ad1ff;
const WARLORD_CLAWS = 8;

export interface WarlordModel extends AlienModel {
  /** The bubble shown while the shield is up. */
  shield: THREE.Mesh;
}

/**
 * The Warlord: a great crowned carapace with a ring of claws, inside a shield bubble, scaled to
 * its hit radius (spec 18.11).
 */
export function createWarlordModel(radius: number): WarlordModel {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const m = materials();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    body.add(mesh);
    return mesh;
  };
  add(new THREE.DodecahedronGeometry(0.55), m.carapace).scale.set(1.25, 0.7, 1.25);
  add(new THREE.ConeGeometry(0.35, 0.5, 6), m.plate, 0, 0.45, 0);
  for (let i = 0; i < WARLORD_CLAWS; i++) {
    const angle = (i / WARLORD_CLAWS) * Math.PI * 2;
    const claw = add(
      new THREE.ConeGeometry(0.07, 0.6, 4),
      m.plate,
      Math.cos(angle) * 0.62,
      -0.2,
      Math.sin(angle) * 0.62,
    );
    claw.rotation.set(Math.sin(angle) * 2.4, 0, -Math.cos(angle) * 2.4);
    // A crown of green eyes between the claws.
    const eye = angle + Math.PI / WARLORD_CLAWS;
    add(
      new THREE.IcosahedronGeometry(0.06),
      m.glow,
      Math.cos(eye) * 0.5,
      0.18,
      Math.sin(eye) * 0.5,
    );
  }
  add(new THREE.IcosahedronGeometry(0.16), m.glow, 0, -0.1, 0.62);
  body.scale.setScalar(radius);
  group.add(body);
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(radius * SHIELD_SCALE, 24, 16),
    new THREE.MeshStandardMaterial({
      color: SHIELD_COLOR,
      emissive: SHIELD_COLOR,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: SHIELD_OPACITY,
      depthWrite: false,
    }),
  );
  group.add(shield);
  return { group, glow: m.glow, shield };
}

/** The wormhole key: a pale core in two rings, unlike relics and minerals (spec 18.11). */
export function createKeyModel(): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: KEY_COLOR,
    emissive: KEY_EMISSIVE,
    emissiveIntensity: 1.6,
    flatShading: true,
  });
  group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.45), material));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 6, 24), material);
  const tilted = ring.clone();
  tilted.rotation.x = Math.PI / 2;
  group.add(ring, tilted);
  return group;
}
