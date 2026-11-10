import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beaconLevel } from '../calc/cinematic';
import { createLaunchBayModel } from './launch-bay';
import { createGlowPoints, flatMaterial } from './materials';

export interface MothershipModel {
  group: THREE.Group;
  /** The door of the bay, whose leaves slide over `slide`. */
  doors: { mesh: THREE.Object3D; closedX: number; slide: number }[];
  /** The signal on the outside, above the door. */
  signalLights: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }[];
  /** Where the door and the cradle are along X, on the way the lander flies. */
  doorX: number;
  cradleX: number;
  /** Red to port and green to starboard (spec 9.1). */
  navigationLights: { port: THREE.Object3D; starboard: THREE.Object3D };
  /** The white lights on top and at the tail, which flash in turn. */
  strobes: THREE.Object3D[];
  /** Runs the strobes. */
  update(seconds: number): void;
}

/** The silhouette of the intro's art, as [radius, position along the ship], from tail to nose. */
const HULL_PROFILE: readonly (readonly [number, number])[] = [
  [0.01, -78],
  [16, -74],
  [28, -56],
  [36, -26],
  [38, 6],
  [34, 36],
  [22, 62],
  [9, 76],
  [0.01, 80],
];
const HULL_SEGMENTS = 18;
const BAY_SCALE = 0.72;
const BAY_DOOR_Z = -14;
const BAY_BACK_Z = 26;
const WINDOW_RADIUS = 13;
const WINDOW_RING = 16;
const WINDOW_Z = 44;
const WINDOW_Y = 18;
const FIN_COUNT = 3;
const SIGNAL_Y = 15;
const SIGNAL_SPACING = 4.4;

/** The rows of windows along both flanks, above the hangars. */
const WINDOW_ROWS_FROM_Z = -34;
const WINDOW_ROWS_TO_Z = 56;
const WINDOW_STEP = 4;
const WINDOW_ANGLES = [0.45, 0.62];
const WINDOW_SIZE: readonly [number, number, number] = [0.4, 0.9, 1.6];
const WINDOW_LIFT = 0.15;
/** A share of the windows stay dark, as in any crewed ship at night. */
const WINDOW_DARK_SHARE = 0.3;

const NAVIGATION_Z = 40;
const NAVIGATION_RADIUS = 1.2;
const NAVIGATION_GLOW = 7;
const STROBE_RADIUS = 0.9;
const STROBE_GLOW = 9;
/** The strobes flash one after the other. */
const STROBE_PHASE_STEP = 0.5;
const TAIL_Z = -77;

const MAST_Z = 20;
const MAST_HEIGHT = 14;
const DISH_RADIUS = 3.2;
const RADIATOR_Z = -30;
const RADIATOR_X = 8;
const RADIATOR_SIZE: readonly [number, number, number] = [1, 10, 16];
const NOZZLE_COUNT = 3;
const NOZZLE_RING = 9;
const NOZZLE_Z = -72;
const NOZZLE_LENGTH = 10;

/** The hull's radius at a position along it, from the profile. */
function hullRadius(along: number): number {
  for (let i = 1; i < HULL_PROFILE.length; i++) {
    const [radiusBefore, alongBefore] = HULL_PROFILE[i - 1]!;
    const [radiusAfter, alongAfter] = HULL_PROFILE[i]!;
    if (along <= alongAfter) {
      const k = (along - alongBefore) / (alongAfter - alongBefore);
      return radiusBefore + (radiusAfter - radiusBefore) * k;
    }
  }
  return 0;
}

/** A deterministic sequence, so that the same windows are dark every time. */
function sequence(start: number): () => number {
  let state = start;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** A small light with its halo, which can be turned on and off as one. */
function createLamp(color: THREE.ColorRepresentation, radius: number, glow: number): THREE.Group {
  const lamp = new THREE.Group();
  lamp.add(
    new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), new THREE.MeshBasicMaterial({ color })),
  );
  lamp.add(createGlowPoints([{ position: [0, 0, 0], color, size: glow }]));
  return lamp;
}

/**
 * Seen from the outside, with the nose toward +Z. The bay of the missions rides on its -X side as
 * a hangar, and a closed hangar balances it on the other.
 */
export function createMothershipModel(): MothershipModel {
  const group = new THREE.Group();
  const shell = flatMaterial(0xcdd5ea, { metalness: 0.1, roughness: 0.6 });
  const trim = flatMaterial(0x9099bd, { metalness: 0.1, roughness: 0.6 });
  const podShell = flatMaterial(0xaab3d0, { metalness: 0.1, roughness: 0.6 });
  const dark = flatMaterial(0x2a2d35, { metalness: 0.3, roughness: 0.7 });

  const hull = new THREE.Mesh(
    new THREE.LatheGeometry(
      HULL_PROFILE.map(([radius, along]) => new THREE.Vector2(radius, along)),
      HULL_SEGMENTS,
    ).rotateX(Math.PI / 2),
    shell,
  );
  group.add(hull);

  // The porthole, on top near the nose, lit from inside.
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(WINDOW_RING, WINDOW_RING, 2, 16), trim);
  ring.position.set(0, WINDOW_Y, WINDOW_Z);
  ring.rotation.x = -0.75;
  group.add(ring);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(WINDOW_RADIUS, WINDOW_RADIUS, 2.4, 16),
    new THREE.MeshStandardMaterial({
      color: 0x5b8cff,
      emissive: 0x3a62d0,
      emissiveIntensity: 1.8,
      metalness: 0.2,
      roughness: 0.15,
    }),
  );
  glass.position.copy(ring.position);
  glass.rotation.copy(ring.rotation);
  group.add(glass);

  // Rows of windows along the flanks, each a lit box standing just off the hull.
  const random = sequence(1234);
  const windowParts: THREE.BufferGeometry[] = [];
  for (let z = WINDOW_ROWS_FROM_Z; z <= WINDOW_ROWS_TO_Z; z += WINDOW_STEP) {
    const radius = hullRadius(z) + WINDOW_LIFT;
    for (const angle of WINDOW_ANGLES) {
      for (const side of [-1, 1]) {
        if (random() < WINDOW_DARK_SHARE) continue;
        const part = new THREE.BoxGeometry(...WINDOW_SIZE);
        part.rotateZ(side * angle);
        part.translate(side * Math.cos(angle) * radius, Math.sin(angle) * radius, z);
        windowParts.push(part);
      }
    }
  }
  group.add(
    new THREE.Mesh(mergeGeometries(windowParts), new THREE.MeshBasicMaterial({ color: 0xffe2b0 })),
  );

  // Fins at the tail, splayed as in the art.
  for (let i = 0; i < FIN_COUNT; i++) {
    const angle = Math.PI / 2 + (i / FIN_COUNT) * Math.PI * 2;
    const shape = new THREE.Shape()
      .moveTo(0, 0)
      .lineTo(26, -22)
      .lineTo(28, -40)
      .lineTo(6, -28)
      .closePath();
    const fin = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false }),
      trim,
    );
    fin.position.set(Math.cos(angle) * 22, Math.sin(angle) * 22, -40);
    fin.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    group.add(fin);
  }

  // Engine nozzles at the tail, dark and never lit (spec 8).
  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const angle = Math.PI / 2 + (i / NOZZLE_COUNT) * Math.PI * 2;
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(4, 6, NOZZLE_LENGTH, 10, 1, true).rotateX(Math.PI / 2),
      dark,
    );
    nozzle.position.set(
      Math.cos(angle) * NOZZLE_RING,
      Math.sin(angle) * NOZZLE_RING,
      NOZZLE_Z - NOZZLE_LENGTH / 2,
    );
    group.add(nozzle);
  }

  // A mast with a dish on top, and radiator panels behind it.
  const mastBase = hullRadius(MAST_Z);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, MAST_HEIGHT, 6), trim);
  mast.position.set(0, mastBase + MAST_HEIGHT / 2, MAST_Z);
  group.add(mast);
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(DISH_RADIUS, DISH_RADIUS * 0.4, 1.2, 12),
    trim,
  );
  dish.position.set(0, mastBase + MAST_HEIGHT + 0.6, MAST_Z);
  dish.rotation.x = -0.6;
  group.add(dish);
  for (const x of [-RADIATOR_X, RADIATOR_X]) {
    const radiator = new THREE.Mesh(new THREE.BoxGeometry(...RADIATOR_SIZE), dark);
    radiator.position.set(x, hullRadius(RADIATOR_Z) + RADIATOR_SIZE[1] / 2 - 1, RADIATOR_Z);
    group.add(radiator);
  }

  // The bay: the model of the missions, turned so that its door looks along -X.
  const bay = createLaunchBayModel();
  const bayLength = (BAY_BACK_Z - BAY_DOOR_Z) * BAY_SCALE;
  const backX = -30;
  const doorX = backX - bayLength;
  const cradleX = doorX - BAY_DOOR_Z * BAY_SCALE;
  bay.group.scale.setScalar(BAY_SCALE);
  bay.group.rotation.y = Math.PI / 2;
  bay.group.position.x = cradleX;
  group.add(bay.group);

  // The closed hangar on the other side.
  const hangar = new THREE.Mesh(new THREE.BoxGeometry(bayLength, 15, 24), podShell);
  hangar.position.set(-backX + bayLength / 2, 1.5, 0);
  group.add(hangar);

  // The signal, on the outside above the door, so that the camera can see it from afar.
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1, 6, 18), flatMaterial(0x14171c));
  panel.position.set(doorX - 0.4, SIGNAL_Y, 0);
  group.add(panel);
  const signalLights = [-1, 0, 1].map((slot) => {
    const material = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.4 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), material);
    mesh.position.set(doorX - 1.2, SIGNAL_Y, slot * SIGNAL_SPACING);
    group.add(mesh);
    return { mesh, material };
  });

  // Navigation lights on the flanks: the nose is +Z and up is +Y, so port is the +X side.
  const navigationRadius = hullRadius(NAVIGATION_Z) + NAVIGATION_RADIUS * 0.5;
  const port = createLamp(0xff3030, NAVIGATION_RADIUS, NAVIGATION_GLOW);
  port.position.set(navigationRadius, 0, NAVIGATION_Z);
  const starboard = createLamp(0x30ff60, NAVIGATION_RADIUS, NAVIGATION_GLOW);
  starboard.position.set(-navigationRadius, 0, NAVIGATION_Z);
  group.add(port, starboard);

  // White strobes on the mast and at the tail.
  const strobes = [
    [0, mastBase + MAST_HEIGHT + 2, MAST_Z],
    [0, 0, TAIL_Z - 1],
  ].map(([x, y, z]) => {
    const strobe = createLamp(0xffffff, STROBE_RADIUS, STROBE_GLOW);
    strobe.position.set(x!, y!, z!);
    group.add(strobe);
    return strobe;
  });

  let time = 0;
  return {
    group,
    doors: bay.doors,
    signalLights,
    doorX,
    cradleX,
    navigationLights: { port, starboard },
    strobes,
    update(seconds) {
      time += seconds;
      strobes.forEach((strobe, i) => {
        strobe.visible = beaconLevel(time, i * STROBE_PHASE_STEP) === 1;
      });
    },
  };
}
