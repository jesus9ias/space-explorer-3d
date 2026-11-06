import * as THREE from 'three';
import { flatMaterial } from './materials';

export interface SleepChamberModel {
  group: THREE.Group;
  /** The lamp of the capsule, which breathes with whoever sleeps in it. */
  lamp: THREE.MeshBasicMaterial;
  /** Moves the stars past the window. */
  update(seconds: number): void;
}

const ROOM_WIDTH = 8;
const ROOM_HEIGHT = 5;
const ROOM_LENGTH = 14;
const RIB_STEP = 2.5;
const CAPSULE_SPACING = 3.2;
const WINDOW_Z = -ROOM_LENGTH / 2;
const WINDOW_WIDTH = 4.6;
const WINDOW_HEIGHT = 2.2;
const WINDOW_Y = 2.6;
const STAR_COUNT = 120;
const STAR_SPEED = 3;

function createCapsule(occupied: boolean): { group: THREE.Group; lamp: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const steel = flatMaterial(0x59626f, { emissive: 0x20262e, metalness: 0.5 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0x66e0ff });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 3.4), steel);
  base.position.y = 0.35;
  group.add(base);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.08, 3.1), lamp);
  strip.position.y = 0.62;
  group.add(strip);

  if (occupied) {
    const suit = flatMaterial(0xc8cede, { emissive: 0x141a24 });
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.3, 1.5, 4, 8).rotateX(Math.PI / 2),
      suit,
    );
    body.position.set(0, 0.98, -0.15);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 8),
      flatMaterial(0xd8b89a, { emissive: 0x241a14 }),
    );
    head.position.set(0, 1.02, 1.05);
    group.add(body, head);
  }

  const glass = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.72, 2.1, 6, 16).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xa8dcff,
      emissive: 0x1c5a78,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    }),
  );
  glass.position.y = 0.92;
  group.add(glass);

  return { group, lamp };
}

/** The room where the explorer sleeps through the journey, with the bay's materials. */
export function createSleepChamberModel(): SleepChamberModel {
  const group = new THREE.Group();
  const hull = flatMaterial(0x39414d, { emissive: 0x1b2028, metalness: 0.4, side: THREE.BackSide });
  const ribs = flatMaterial(0x59626f, { emissive: 0x20262e, metalness: 0.5 });
  const strip = new THREE.MeshBasicMaterial({ color: 0xbfe3ff });

  const room = new THREE.Mesh(new THREE.BoxGeometry(ROOM_WIDTH, ROOM_HEIGHT, ROOM_LENGTH), hull);
  room.position.y = ROOM_HEIGHT / 2;
  group.add(room);

  for (let z = -ROOM_LENGTH / 2 + RIB_STEP; z < ROOM_LENGTH / 2; z += RIB_STEP) {
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.2, ROOM_HEIGHT, 0.3), ribs);
      rib.position.set((side * ROOM_WIDTH) / 2 - side * 0.1, ROOM_HEIGHT / 2, z);
      group.add(rib);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(ROOM_WIDTH, 0.15, 0.3), ribs);
    top.position.set(0, ROOM_HEIGHT - 0.08, z);
    group.add(top);
  }
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, ROOM_LENGTH), strip);
  ceiling.position.set(0, ROOM_HEIGHT - 0.02, 0);
  group.add(ceiling);

  // Three capsules, and only the one in the middle is in use.
  const capsules = [-1, 0, 1].map((slot) => {
    const capsule = createCapsule(slot === 0);
    capsule.group.position.x = slot * CAPSULE_SPACING;
    capsule.group.position.z = 1.4;
    group.add(capsule.group);
    return capsule;
  });

  // The window at the far end: a black pane, with the stars rushing past beyond it.
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(WINDOW_WIDTH, WINDOW_HEIGHT),
    new THREE.MeshBasicMaterial({ color: 0x03040a }),
  );
  pane.position.set(0, WINDOW_Y, WINDOW_Z + 0.02);
  group.add(pane);
  const positions = new Float32Array(STAR_COUNT * 3);
  const speeds = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    positions.set(
      [(Math.random() - 0.5) * WINDOW_WIDTH, (Math.random() - 0.5) * WINDOW_HEIGHT, 0],
      i * 3,
    );
    speeds[i] = STAR_SPEED * (0.2 + Math.random() * 0.8);
  }
  const position = new THREE.BufferAttribute(positions, 3);
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', position);
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false }),
  );
  stars.position.set(0, WINDOW_Y, WINDOW_Z + 0.05);
  stars.frustumCulled = false;
  group.add(stars);

  return {
    group,
    lamp: capsules[1]!.lamp,
    update(seconds) {
      for (let i = 0; i < STAR_COUNT; i++) {
        const x = position.getX(i) - speeds[i]! * seconds;
        position.setX(i, x < -WINDOW_WIDTH / 2 ? x + WINDOW_WIDTH : x);
      }
      position.needsUpdate = true;
    },
  };
}
