import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONSTANTS } from '../../core/constants';
import { flatMaterial } from './materials';

export interface LaunchBayModel {
  group: THREE.Group;
  /** The two door leaves, with their closed X and the way each one slides. */
  doors: { mesh: THREE.Object3D; closedX: number; slide: number }[];
  signalLights: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }[];
  /** The arms of the cradle, each turning about its post, with the claw at its tip. */
  arms: { pivot: THREE.Object3D; tip: THREE.Object3D }[];
  /** The gangway from the wall to the lander's hatch. */
  gangway: THREE.Object3D;
  /** The door's opening, in the units of the lander. */
  opening: { width: number; height: number };
  /** Opens the arms, from holding the lander, 0, to clear of it, 1. */
  setRelease(open: number): void;
  /** Puts the gangway out to the lander, 1, or back in the wall, 0. */
  setGangway(out: number): void;
}

/**
 * The bay is built around the lander, which lies in the cradle with its center at the origin's
 * height (spec 5.1): about five landers wide at its door.
 */
const HALF_WIDTH = 9;
const FLOOR = -4.5;
const CEILING = 7;
const DOOR_Z = -9;
const BACK_Z = 14;
const OPENING_HALF_WIDTH = 6;
const OPENING_BOTTOM = -4;
const OPENING_TOP = 4.4;
const WALL = 1;
const RIB_STEP = 4;
const SIGNAL_Y = 5.6;
const SIGNAL_SPACING = 1.8;
const SIGNAL_RADIUS = 0.6;

/** The lying lander's center, where the arms hold it (spec 5.1). */
const CRADLE_Y = CONSTANTS.LANDER_CENTER_HEIGHT;
const POST_X = 2.6;
const POST_WIDTH = 0.5;
const ARM_Z: readonly number[] = [-0.6, 0.6];
const ARM_LENGTH = 1.9;
const ARM_THICKNESS = 0.3;
const CLAW_SIZE: readonly [number, number, number] = [0.25, 0.7, 0.45];
/** How far the arms swing down and out to let the lander go. */
const ARM_OPEN_ANGLE = 1.9;

/** The gangway comes from the -X wall, over the lander, to its hatch and ladder. */
const GANGWAY_LENGTH = 8;
const GANGWAY_WIDTH = 1;
const GANGWAY_Y = 2.1;
const GANGWAY_Z = -0.4;
const RAIL_HEIGHT = 0.6;

const box = (width: number, height: number, depth: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(width, height, depth).translate(x, y, z);

const merged = (parts: THREE.BufferGeometry[], material: THREE.Material) =>
  new THREE.Mesh(mergeGeometries(parts), material);

/**
 * The inside of the mothership, around the lander at the origin, looking along -Z. Its light comes
 * from emissive materials, because a new light would recompile the others (spec 10.1).
 */
export function createLaunchBayModel(): LaunchBayModel {
  const group = new THREE.Group();
  const hull = flatMaterial(0x39414d, { emissive: 0x1b2028, metalness: 0.4 });
  const ribs = flatMaterial(0x59626f, { emissive: 0x20262e, metalness: 0.5 });
  const steel = flatMaterial(0x79828e, { emissive: 0x262b33, metalness: 0.5 });
  const hazard = flatMaterial(0xe0a81c, { emissive: 0x5a4208 });
  const dark = flatMaterial(0x14171c);
  const strip = new THREE.MeshBasicMaterial({ color: 0xbfe3ff });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const length = BACK_Z - DOOR_Z;
  const middleZ = (BACK_Z + DOOR_Z) / 2;
  const middleY = (FLOOR + CEILING) / 2;
  const height = CEILING - FLOOR;
  const width = HALF_WIDTH * 2;

  group.add(
    merged(
      [
        box(width + WALL * 2, WALL, length, 0, FLOOR - WALL / 2, middleZ),
        box(width + WALL * 2, WALL, length, 0, CEILING + WALL / 2, middleZ),
        box(WALL, height, length, -HALF_WIDTH - WALL / 2, middleY, middleZ),
        box(WALL, height, length, HALF_WIDTH + WALL / 2, middleY, middleZ),
        box(width, height, WALL, 0, middleY, BACK_Z + WALL / 2),
        // The front wall, around the opening.
        box(width, CEILING - OPENING_TOP, WALL, 0, (CEILING + OPENING_TOP) / 2, DOOR_Z - WALL / 2),
        box(
          width,
          OPENING_BOTTOM - FLOOR,
          WALL,
          0,
          (OPENING_BOTTOM + FLOOR) / 2,
          DOOR_Z - WALL / 2,
        ),
        ...[-1, 1].map((side) =>
          box(
            HALF_WIDTH - OPENING_HALF_WIDTH,
            OPENING_TOP - OPENING_BOTTOM,
            WALL,
            (side * (HALF_WIDTH + OPENING_HALF_WIDTH)) / 2,
            (OPENING_TOP + OPENING_BOTTOM) / 2,
            DOOR_Z - WALL / 2,
          ),
        ),
      ],
      hull,
    ),
  );

  const ribParts: THREE.BufferGeometry[] = [];
  const stripParts: THREE.BufferGeometry[] = [];
  for (let z = DOOR_Z + RIB_STEP; z < BACK_Z; z += RIB_STEP) {
    ribParts.push(
      box(width, 0.4, 0.5, 0, CEILING - 0.2, z),
      box(width, 0.2, 0.5, 0, FLOOR + 0.1, z),
    );
    for (const side of [-1, 1]) {
      ribParts.push(box(0.4, height, 0.5, side * (HALF_WIDTH - 0.2), middleY, z));
      // A lamp on each rib, low on the walls.
      stripParts.push(box(0.1, 1.5, 0.35, side * (HALF_WIDTH - 0.45), FLOOR + 2.2, z));
    }
  }
  group.add(merged(ribParts, ribs));

  // Strips along the ceiling lead the eye to the door.
  for (const x of [-4, 4]) stripParts.push(box(0.4, 0.1, length, x, CEILING - 0.06, middleZ));
  group.add(merged(stripParts, strip));

  // Floor lights along the rails, the lander's way out.
  const amberParts: THREE.BufferGeometry[] = [];
  for (const x of [-3.2, 3.2]) amberParts.push(box(0.18, 0.08, length, x, FLOOR + 0.04, middleZ));
  group.add(merged(amberParts, amber));

  // The cradle: rails on the floor, and two posts on each side of the lander.
  const postHeight = CRADLE_Y - FLOOR;
  group.add(
    merged(
      [
        ...[-2, 2].map((x) => box(0.35, 0.2, length, x, FLOOR + 0.1, middleZ)),
        ...[-1, 1].flatMap((side) =>
          ARM_Z.map((z) =>
            box(POST_WIDTH, postHeight, POST_WIDTH, side * POST_X, FLOOR + postHeight / 2, z),
          ),
        ),
      ],
      steel,
    ),
  );

  // The arms, which turn about the top of their posts and hold the lander's descent stage.
  const arms = [-1, 1].flatMap((side) =>
    ARM_Z.map((z) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * POST_X, CRADLE_Y, z);
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(ARM_LENGTH, ARM_THICKNESS, ARM_THICKNESS),
        steel,
      );
      arm.position.x = (-side * ARM_LENGTH) / 2;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(...CLAW_SIZE), dark);
      tip.position.x = -side * ARM_LENGTH;
      pivot.add(arm, tip);
      group.add(pivot);
      return { pivot, tip, side };
    }),
  );

  // The gangway: a walkway with rails, from the wall to the hatch, that slides back into the wall.
  const gangway = new THREE.Group();
  gangway.add(
    merged(
      [
        box(GANGWAY_LENGTH, 0.12, GANGWAY_WIDTH, GANGWAY_LENGTH / 2, 0, 0),
        ...[-1, 1].map((side) =>
          box(
            GANGWAY_LENGTH,
            RAIL_HEIGHT,
            0.06,
            GANGWAY_LENGTH / 2,
            RAIL_HEIGHT / 2 + 0.06,
            (side * GANGWAY_WIDTH) / 2,
          ),
        ),
      ],
      steel,
    ),
  );
  const treads: THREE.BufferGeometry[] = [];
  for (let x = 0.5; x < GANGWAY_LENGTH; x += 1)
    treads.push(box(0.1, 0.03, GANGWAY_WIDTH, x, 0.07, 0));
  gangway.add(merged(treads, hazard));
  gangway.position.set(-HALF_WIDTH, GANGWAY_Y, GANGWAY_Z);
  group.add(gangway);

  // Hazard stripes on the sill of the opening.
  const hazardParts: THREE.BufferGeometry[] = [];
  const sillStripes = 10;
  for (let i = 0; i < sillStripes; i++) {
    const x = -OPENING_HALF_WIDTH + (i + 0.5) * ((OPENING_HALF_WIDTH * 2) / sillStripes);
    hazardParts.push(box(0.6, 0.15, 0.5, x, OPENING_BOTTOM + 0.05, DOOR_Z + 0.25));
  }
  group.add(merged(hazardParts, hazard));

  // The door: two leaves just inside the front wall, which slide along it to open. Inside, so
  // that the open leaves stay within the hull of the cinematics.
  const leafWidth = OPENING_HALF_WIDTH + 0.5;
  const leafHeight = OPENING_TOP - OPENING_BOTTOM + 1;
  const leafZ = DOOR_Z + 0.35;
  const leafY = (OPENING_TOP + OPENING_BOTTOM) / 2;
  // The leaves are lighter than the bay, with a hazard band and a dark edge where they meet, on
  // both faces, so that they read as a door from inside and from outside.
  const leafMaterial = flatMaterial(0x9aa4b4, { emissive: 0x2c3139, metalness: 0.4 });
  const doors = [-1, 1].map((side) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, leafHeight, 0.5), leafMaterial);
    for (const face of [-0.3, 0.3]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, 1.2, 0.1), hazard);
      band.position.set(0, -1.5, face);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.5, leafHeight, 0.1), dark);
      edge.position.set((-side * (leafWidth - 0.5)) / 2, 0, face);
      leaf.add(band, edge);
    }
    const closedX = (side * leafWidth) / 2;
    leaf.position.set(closedX, leafY, leafZ);
    group.add(leaf);
    return { mesh: leaf, closedX, slide: side * leafWidth };
  });

  // The signal, above the door.
  group.add(new THREE.Mesh(box(6, 1.8, 0.5, 0, SIGNAL_Y, DOOR_Z + 0.25), dark));
  const signalLights = [-1, 0, 1].map((slot) => {
    const material = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.4 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(SIGNAL_RADIUS, 14, 10), material);
    mesh.position.set(slot * SIGNAL_SPACING, SIGNAL_Y, DOOR_Z + 0.55);
    group.add(mesh);
    return { mesh, material };
  });

  return {
    group,
    doors,
    signalLights,
    arms: arms.map(({ pivot, tip }) => ({ pivot, tip })),
    gangway,
    opening: { width: OPENING_HALF_WIDTH * 2, height: OPENING_TOP - OPENING_BOTTOM },
    setRelease(open) {
      const k = Math.min(1, Math.max(0, open));
      for (const { pivot, side } of arms) pivot.rotation.z = side * k * ARM_OPEN_ANGLE;
    },
    setGangway(out) {
      const k = Math.min(1, Math.max(0, out));
      gangway.position.x = -HALF_WIDTH - GANGWAY_LENGTH * (1 - k);
    },
  };
}
