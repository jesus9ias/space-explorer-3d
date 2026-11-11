import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONSTANTS } from '../../core/constants';
import { beaconLevel, lightsOn } from '../calc/cinematic';
import { createLaunchBayModel, type LaunchBayModel } from './launch-bay';
import { createGlowPoints, flatMaterial } from './materials';

export interface MothershipModel {
  group: THREE.Group;
  /** The bay of the missions, inside the hull, with its door looking along -X. */
  bay: LaunchBayModel;
  /** The door of the bay, whose leaves slide over `slide`. */
  doors: { mesh: THREE.Object3D; closedX: number; slide: number }[];
  /** The signal of the bay, inside it above the door. */
  signalLights: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }[];
  /** Where the door and the cradle are along X, on the way the lander flies. */
  doorX: number;
  cradleX: number;
  /** The white lights around the door's frame, in the order they come on. */
  frameLights: THREE.Object3D[];
  /** Red to port and green to starboard (spec 9.1). */
  navigationLights: { port: THREE.Object3D; starboard: THREE.Object3D };
  /** The white lights on top and at the tail, which flash in turn. */
  strobes: THREE.Object3D[];
  /** The hull's radius at a position along it, from tail, -Z, to nose, +Z. */
  hullRadiusAt(along: number): number;
  /** Turns the lights of the frame on in sequence, from none, 0, to all, 1. */
  setGuideLights(progress: number): void;
  /** Runs the strobes. */
  update(seconds: number): void;
}

/** The lander and the bay are drawn this many times their size in a mission (spec 9.1). */
export const CINEMATIC_SCALE = 2;

/** The silhouette of the intro's art, as [radius, position along the ship], from tail to nose. */
const HULL_PROFILE: readonly (readonly [number, number])[] = [
  [0, -78],
  [16, -74],
  [28, -56],
  [36, -26],
  [38, 6],
  [34, 36],
  [22, 62],
  [9, 76],
  [0, 80],
];
/** The hull is smooth, so it has many rings and segments (spec 9.1). */
const HULL_RINGS = 64;
const HULL_SEGMENTS = 64;
/** Where the door is along X: on the -X side, flush with the hull. */
const DOOR_X = -36;
/** The hull is cut this far beyond the door's opening, under the frame. */
const HOLE_MARGIN = 0.8;
const FRAME_WIDTH = 3.5;
const FRAME_DEPTH = 4;
const FRAME_X = -37;
const FRAME_LIGHTS_ALONG = 5;
const FRAME_LIGHTS_ACROSS = 2;
const FRAME_LIGHT_RADIUS = 0.6;
const FRAME_LIGHT_GLOW = 5;
const FRAME_LIGHT_INSET = 1.6;
/** How much of the set's light the inside of the bay keeps. */
const BAY_SHADE = 0.3;

const SEAM_POSITIONS = [-50, -20, 10, 40, 60];
const SEAM_RADIUS = 0.16;
const BELT_FROM = -12;
const BELT_TO = 14;
const BELT_LIFT = 0.4;

const BRIDGE_Z = 48;
const BRIDGE_SIZE: readonly [number, number, number] = [12, 3.6, 9];
const BRIDGE_SINK = 0.5;
const BRIDGE_GLASS_HEIGHT = 1.2;

const FIN_COUNT = 3;
const FIN_SCALE = 0.8;
const FIN_RING = 20;
const FIN_Z = -40;

const SKIRT_FROM = -66;
const SKIRT_TO = -80;
const SKIRT_END_RADIUS = 13;
const NOZZLE_COUNT = 3;
const NOZZLE_RING = 7;
const NOZZLE_Z = -79;
const NOZZLE_LENGTH = 8;

/** The rows of windows along both flanks, above the bay. */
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
const TAIL_Z = -82;

const MAST_Z = 20;
const MAST_HEIGHT = 16;
const DISH_RADIUS = 5;
const RADIATOR_Z = -30;
const RADIATOR_X = 9;
const RADIATOR_HEIGHT = 7;
const RADIATOR_LENGTH = 14;
const RADIATOR_FINS = 7;
const RADIATOR_FIN_WIDTH = 3;

interface Ring {
  radius: number;
  along: number;
}

/** The hull's rings, from the profile through a spline, from tail to nose. */
function hullRings(): Ring[] {
  const curve = new THREE.CatmullRomCurve3(
    HULL_PROFILE.map(([radius, along]) => new THREE.Vector3(radius, along, 0)),
    false,
    'centripetal',
  );
  return curve
    .getPoints(HULL_RINGS)
    .map((point) => ({ radius: Math.max(0, point.x), along: point.y }));
}

function radiusAt(rings: readonly Ring[], along: number): number {
  for (let i = 1; i < rings.length; i++) {
    const before = rings[i - 1]!;
    const after = rings[i]!;
    if (along <= after.along) {
      const k = (along - before.along) / Math.max(1e-6, after.along - before.along);
      return before.radius + (after.radius - before.radius) * Math.min(1, Math.max(0, k));
    }
  }
  return 0;
}

interface Hole {
  zMin: number;
  zMax: number;
  yMin: number;
  yMax: number;
}

/**
 * A smooth surface of revolution around Z, from its rings, with shared vertices. A hole, on the
 * -X side, leaves out the faces whose middle falls within it.
 */
function createRevolvedGeometry(
  rings: readonly Ring[],
  segments: number,
  hole?: Hole,
): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const { radius, along } of rings) {
    for (let j = 0; j < segments; j++) {
      const angle = (j / segments) * Math.PI * 2;
      positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, along);
    }
  }
  const at = (i: number, j: number) => i * segments + (j % segments);
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const middleZ = (rings[i]!.along + rings[i + 1]!.along) / 2;
    const middleRadius = (rings[i]!.radius + rings[i + 1]!.radius) / 2;
    for (let j = 0; j < segments; j++) {
      if (hole) {
        const angle = ((j + 0.5) / segments) * Math.PI * 2;
        const x = Math.cos(angle) * middleRadius;
        const y = Math.sin(angle) * middleRadius;
        if (x < 0 && middleZ > hole.zMin && middleZ < hole.zMax && y > hole.yMin && y < hole.yMax) {
          continue;
        }
      }
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i + 1, j + 1);
      const d = at(i, j + 1);
      indices.push(a, c, b, a, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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

const box = (width: number, height: number, depth: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(width, height, depth).translate(x, y, z);

/**
 * Seen from the outside, with the nose toward +Z. The bay of the missions sits inside the hull on
 * its -X side, behind a door flush with the hull in a frame ringed by guide lights.
 */
export function createMothershipModel(): MothershipModel {
  const group = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xcdd5ea, metalness: 0.1, roughness: 0.6 });
  const belt = new THREE.MeshStandardMaterial({ color: 0xa9b2cc, metalness: 0.15, roughness: 0.6 });
  const trim = flatMaterial(0x9099bd, { metalness: 0.1, roughness: 0.6 });
  const dark = flatMaterial(0x2a2d35, { metalness: 0.3, roughness: 0.7 });
  const seam = flatMaterial(0x6b7390, { metalness: 0.2, roughness: 0.7 });

  // The bay: the model of the missions, larger, turned so that its door looks along -X, and set
  // so that the lander's center in the cradle is at y = 0.
  const bay = createLaunchBayModel();
  const bayScale = CINEMATIC_SCALE;
  const bayBox = new THREE.Box3().setFromObject(bay.group);
  const doorLocalZ = bayBox.min.z;
  const doorX = DOOR_X;
  const cradleX = doorX - doorLocalZ * bayScale;
  const bayY = -CONSTANTS.LANDER_CENTER_HEIGHT * bayScale;
  bay.group.scale.setScalar(bayScale);
  bay.group.rotation.y = Math.PI / 2;
  bay.group.position.set(cradleX, bayY, 0);
  group.add(bay.group);
  // The set's sun casts no shadows, so it would light the inside of the bay through the hull. Its
  // surfaces keep little of that light, and the bay shows by its own strips and lamps.
  bay.group.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
      const shaded = object.material.clone();
      shaded.color.multiplyScalar(BAY_SHADE);
      object.material = shaded;
    }
  });

  // The opening of the door, in the ship's frame: the bay's X becomes -Z.
  const openingHalfZ = (bay.opening.width / 2) * bayScale;
  const openingBottom = bayY + (bay.doors[0]!.mesh.position.y - bay.opening.height / 2) * bayScale;
  const openingTop = openingBottom + bay.opening.height * bayScale;

  const rings = hullRings();
  // The hull and its belt are cut under the frame, where the door is.
  const hole: Hole = {
    zMin: -openingHalfZ - HOLE_MARGIN,
    zMax: openingHalfZ + HOLE_MARGIN,
    yMin: openingBottom - HOLE_MARGIN,
    yMax: openingTop + HOLE_MARGIN,
  };
  const hull = new THREE.Mesh(createRevolvedGeometry(rings, HULL_SEGMENTS, hole), shell);
  group.add(hull);

  // The frame around the door, proud of the hull, which hides the cut's edge.
  const frameZ = openingHalfZ + FRAME_WIDTH / 2;
  const frameLength = openingHalfZ * 2 + FRAME_WIDTH * 2;
  const frameHeight = openingTop - openingBottom;
  group.add(
    new THREE.Mesh(
      mergeGeometries([
        box(FRAME_DEPTH, FRAME_WIDTH, frameLength, FRAME_X, openingTop + FRAME_WIDTH / 2, 0),
        box(FRAME_DEPTH, FRAME_WIDTH, frameLength, FRAME_X, openingBottom - FRAME_WIDTH / 2, 0),
        ...[-1, 1].map((side) =>
          box(
            FRAME_DEPTH,
            frameHeight,
            FRAME_WIDTH,
            FRAME_X,
            (openingTop + openingBottom) / 2,
            side * frameZ,
          ),
        ),
      ]),
      trim,
    ),
  );

  // The guide lights, around the frame in order: along the top, down one side, back along the
  // bottom and up the other side.
  const lightX = FRAME_X - FRAME_DEPTH / 2 - FRAME_LIGHT_RADIUS * 0.5;
  const lightTop = openingTop + FRAME_WIDTH / 2;
  const lightBottom = openingBottom - FRAME_WIDTH / 2;
  const alongZ = Array.from({ length: FRAME_LIGHTS_ALONG }, (_, i) => {
    const span = openingHalfZ * 2 - FRAME_LIGHT_INSET * 2;
    return -openingHalfZ + FRAME_LIGHT_INSET + (span * i) / (FRAME_LIGHTS_ALONG - 1);
  });
  const acrossY = Array.from({ length: FRAME_LIGHTS_ACROSS }, (_, i) => {
    const span = openingTop - openingBottom;
    return openingTop - (span * (i + 1)) / (FRAME_LIGHTS_ACROSS + 1);
  });
  const framePositions: [number, number, number][] = [
    ...alongZ.map((z): [number, number, number] => [lightX, lightTop, z]),
    ...acrossY.map((y): [number, number, number] => [lightX, y, frameZ]),
    ...alongZ.map((z): [number, number, number] => [lightX, lightBottom, -z]),
    ...acrossY.map((y): [number, number, number] => [lightX, y, -frameZ]).reverse(),
  ];
  const frameLights = framePositions.map((position) => {
    const lamp = createLamp(0xfff6e0, FRAME_LIGHT_RADIUS, FRAME_LIGHT_GLOW);
    lamp.position.set(...position);
    lamp.visible = false;
    group.add(lamp);
    return lamp;
  });

  // Panel seams around the hull, and a wider belt at its middle.
  for (const z of SEAM_POSITIONS) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(
        radiusAt(rings, z) + SEAM_RADIUS * 0.4,
        SEAM_RADIUS,
        6,
        HULL_SEGMENTS,
      ),
      seam,
    );
    ring.position.z = z;
    group.add(ring);
  }
  const beltRings: Ring[] = [];
  for (let z = BELT_FROM; z <= BELT_TO; z += 2) {
    const lift = z === BELT_FROM || z === BELT_TO ? 0 : BELT_LIFT;
    beltRings.push({ radius: radiusAt(rings, z) + lift, along: z });
  }
  group.add(new THREE.Mesh(createRevolvedGeometry(beltRings, HULL_SEGMENTS, hole), belt));

  // The bridge, on top near the nose, with a lit band of glass around it.
  const bridgeY = radiusAt(rings, BRIDGE_Z) + BRIDGE_SIZE[1] / 2 - BRIDGE_SINK;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(...BRIDGE_SIZE), trim);
  bridge.position.set(0, bridgeY, BRIDGE_Z);
  group.add(bridge);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(BRIDGE_SIZE[0] + 0.2, BRIDGE_GLASS_HEIGHT, BRIDGE_SIZE[2] + 0.2),
    new THREE.MeshStandardMaterial({
      color: 0x5b8cff,
      emissive: 0x3a62d0,
      emissiveIntensity: 1.6,
      metalness: 0.2,
      roughness: 0.15,
    }),
  );
  glass.position.set(0, bridgeY + BRIDGE_SIZE[1] / 2 - BRIDGE_GLASS_HEIGHT, BRIDGE_Z);
  group.add(glass);

  // Rows of windows along the flanks, each a lit box standing just off the hull.
  const random = sequence(1234);
  const windowParts: THREE.BufferGeometry[] = [];
  for (let z = WINDOW_ROWS_FROM_Z; z <= WINDOW_ROWS_TO_Z; z += WINDOW_STEP) {
    const radius = radiusAt(rings, z) + WINDOW_LIFT;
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
      .lineTo(26 * FIN_SCALE, -22 * FIN_SCALE)
      .lineTo(28 * FIN_SCALE, -40 * FIN_SCALE)
      .lineTo(6 * FIN_SCALE, -28 * FIN_SCALE)
      .closePath();
    const fin = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false }),
      trim,
    );
    fin.position.set(Math.cos(angle) * FIN_RING, Math.sin(angle) * FIN_RING, FIN_Z);
    fin.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    group.add(fin);
  }

  // The skirt at the tail, which holds the engine nozzles, dark and never lit (spec 8).
  const skirtLength = SKIRT_FROM - SKIRT_TO;
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radiusAt(rings, SKIRT_FROM) + 0.3,
      SKIRT_END_RADIUS,
      skirtLength,
      HULL_SEGMENTS,
      1,
      true,
    ).rotateX(Math.PI / 2),
    dark,
  );
  skirt.position.z = (SKIRT_FROM + SKIRT_TO) / 2;
  group.add(skirt);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(SKIRT_END_RADIUS, HULL_SEGMENTS), dark);
  cap.position.z = SKIRT_TO;
  cap.rotation.y = Math.PI;
  group.add(cap);
  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const angle = Math.PI / 2 + (i / NOZZLE_COUNT) * Math.PI * 2;
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(3, 4.5, NOZZLE_LENGTH, 12, 1, true).rotateX(Math.PI / 2),
      dark,
    );
    nozzle.position.set(
      Math.cos(angle) * NOZZLE_RING,
      Math.sin(angle) * NOZZLE_RING,
      NOZZLE_Z - NOZZLE_LENGTH / 2,
    );
    group.add(nozzle);
  }

  // A mast with a dish on top, and finned radiators behind it.
  const mastBase = radiusAt(rings, MAST_Z);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, MAST_HEIGHT, 6), trim);
  mast.position.set(0, mastBase + MAST_HEIGHT / 2, MAST_Z);
  group.add(mast);
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(DISH_RADIUS, DISH_RADIUS * 0.3, 1.4, 16),
    trim,
  );
  dish.position.set(0, mastBase + MAST_HEIGHT + 0.6, MAST_Z);
  dish.rotation.x = -0.6;
  group.add(dish);
  const radiatorY = radiusAt(rings, RADIATOR_Z) + RADIATOR_HEIGHT / 2 - 1;
  for (const x of [-RADIATOR_X, RADIATOR_X]) {
    const parts = [box(0.6, RADIATOR_HEIGHT, RADIATOR_LENGTH, x, radiatorY, RADIATOR_Z)];
    for (let i = 0; i < RADIATOR_FINS; i++) {
      const z = RADIATOR_Z - RADIATOR_LENGTH / 2 + ((i + 0.5) * RADIATOR_LENGTH) / RADIATOR_FINS;
      parts.push(box(RADIATOR_FIN_WIDTH, RADIATOR_HEIGHT, 0.2, x, radiatorY, z));
    }
    group.add(new THREE.Mesh(mergeGeometries(parts), dark));
  }

  // Navigation lights on the flanks: the nose is +Z and up is +Y, so port is the +X side.
  const navigationRadius = radiusAt(rings, NAVIGATION_Z) + NAVIGATION_RADIUS * 0.5;
  const port = createLamp(0xff3030, NAVIGATION_RADIUS, NAVIGATION_GLOW);
  port.position.set(navigationRadius, 0, NAVIGATION_Z);
  const starboard = createLamp(0x30ff60, NAVIGATION_RADIUS, NAVIGATION_GLOW);
  starboard.position.set(-navigationRadius, 0, NAVIGATION_Z);
  group.add(port, starboard);

  // White strobes on the mast and at the tail.
  const strobes = [
    [0, mastBase + MAST_HEIGHT + 2, MAST_Z],
    [0, 0, TAIL_Z],
  ].map(([x, y, z]) => {
    const strobe = createLamp(0xffffff, STROBE_RADIUS, STROBE_GLOW);
    strobe.position.set(x!, y!, z!);
    group.add(strobe);
    return strobe;
  });

  let time = 0;
  return {
    group,
    bay,
    doors: bay.doors,
    signalLights: bay.signalLights,
    doorX,
    cradleX,
    frameLights,
    navigationLights: { port, starboard },
    strobes,
    hullRadiusAt: (along) => radiusAt(rings, along),
    setGuideLights(progress) {
      const on = lightsOn(progress, frameLights.length);
      frameLights.forEach((light, i) => {
        light.visible = i < on;
      });
    },
    update(seconds) {
      time += seconds;
      strobes.forEach((strobe, i) => {
        strobe.visible = beaconLevel(time, i * STROBE_PHASE_STEP) === 1;
      });
    },
  };
}
