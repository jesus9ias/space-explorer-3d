import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { flatMaterial } from './materials';

export interface LaunchBayModel {
  group: THREE.Group;
  /** The two door leaves, with their closed X and the way each one slides. */
  doors: { mesh: THREE.Object3D; closedX: number; slide: number }[];
  signalLights: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }[];
}

const HALF_WIDTH = 15;
const FLOOR = -8;
const CEILING = 11;
const DOOR_Z = -14;
const BACK_Z = 26;
const OPENING_HALF_WIDTH = 10;
const OPENING_BOTTOM = -6.5;
const OPENING_TOP = 7.5;
const WALL = 1;
const RIB_STEP = 6;
const SIGNAL_Y = 9.2;
const SIGNAL_SPACING = 2.6;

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
      box(width, 0.6, 0.8, 0, CEILING - 0.3, z),
      box(width, 0.3, 0.8, 0, FLOOR + 0.15, z),
    );
    for (const side of [-1, 1]) {
      ribParts.push(box(0.6, height, 0.8, side * (HALF_WIDTH - 0.3), middleY, z));
      // A lamp on each rib, low on the walls.
      stripParts.push(box(0.15, 2.4, 0.5, side * (HALF_WIDTH - 0.65), FLOOR + 3.5, z));
    }
  }
  group.add(merged(ribParts, ribs));

  // Strips along the ceiling lead the eye to the door.
  for (const x of [-7, 7]) stripParts.push(box(0.6, 0.15, length, x, CEILING - 0.1, middleZ));
  group.add(merged(stripParts, strip));

  // Floor lights along the rails, the lander's way out.
  const amberParts: THREE.BufferGeometry[] = [];
  for (const x of [-5, 5]) amberParts.push(box(0.25, 0.1, length, x, FLOOR + 0.05, middleZ));
  group.add(merged(amberParts, amber));

  // The cradle: rails on the floor, and a pedestal with arms under the lander.
  group.add(
    merged(
      [
        ...[-3, 3].map((x) => box(0.5, 0.3, length, x, FLOOR + 0.15, middleZ)),
        box(2.6, 6.6, 2.6, 0, FLOOR + 3.3, 0),
        box(4.6, 0.5, 1.6, 0, FLOOR + 6.75, 0),
      ],
      steel,
    ),
  );

  // Hazard stripes on the sill of the opening.
  const hazardParts: THREE.BufferGeometry[] = [];
  const sillStripes = 10;
  for (let i = 0; i < sillStripes; i++) {
    const x = -OPENING_HALF_WIDTH + (i + 0.5) * ((OPENING_HALF_WIDTH * 2) / sillStripes);
    hazardParts.push(box(1, 0.2, 0.6, x, OPENING_BOTTOM + 0.05, DOOR_Z + 0.25));
  }
  group.add(merged(hazardParts, hazard));

  // The door: two leaves that slide behind the front wall.
  const leafWidth = OPENING_HALF_WIDTH + 0.5;
  const leafHeight = OPENING_TOP - OPENING_BOTTOM + 1;
  const leafZ = DOOR_Z - WALL - 0.3;
  const leafY = (OPENING_TOP + OPENING_BOTTOM) / 2;
  const doors = [-1, 1].map((side) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, leafHeight, 0.5), steel);
    const band = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, 1.2, 0.1), hazard);
    band.position.set(0, -2.5, 0.3);
    leaf.add(band);
    const closedX = (side * leafWidth) / 2;
    leaf.position.set(closedX, leafY, leafZ);
    group.add(leaf);
    return { mesh: leaf, closedX, slide: side * leafWidth };
  });

  // The signal, above the door.
  group.add(new THREE.Mesh(box(8.4, 2.4, 0.6, 0, SIGNAL_Y, DOOR_Z + 0.3), dark));
  const signalLights = [-1, 0, 1].map((slot) => {
    const material = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.4 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), material);
    mesh.position.set(slot * SIGNAL_SPACING, SIGNAL_Y, DOOR_Z + 0.7);
    group.add(mesh);
    return { mesh, material };
  });

  return { group, doors, signalLights };
}
