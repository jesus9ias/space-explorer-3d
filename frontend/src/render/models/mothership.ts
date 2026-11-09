import * as THREE from 'three';
import { createLaunchBayModel } from './launch-bay';
import { flatMaterial } from './materials';

export interface MothershipModel {
  group: THREE.Group;
  /** The door of the bay, whose leaves slide over `slide`. */
  doors: { mesh: THREE.Object3D; closedX: number; slide: number }[];
  /** The signal on the outside, above the door. */
  signalLights: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }[];
  /** Where the door and the cradle are along X, on the way the lander flies. */
  doorX: number;
  cradleX: number;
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

/**
 * Seen from the outside, with the nose toward +Z. The bay of the missions rides on its -X side as
 * a hangar, and a closed hangar balances it on the other.
 */
export function createMothershipModel(): MothershipModel {
  const group = new THREE.Group();
  const shell = flatMaterial(0xcdd5ea, { metalness: 0.1, roughness: 0.6 });
  const trim = flatMaterial(0x9099bd, { metalness: 0.1, roughness: 0.6 });
  const podShell = flatMaterial(0xaab3d0, { metalness: 0.1, roughness: 0.6 });

  const hull = new THREE.Mesh(
    new THREE.LatheGeometry(
      HULL_PROFILE.map(([radius, along]) => new THREE.Vector2(radius, along)),
      HULL_SEGMENTS,
    ).rotateX(Math.PI / 2),
    shell,
  );
  group.add(hull);

  // The porthole, on top near the nose.
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(WINDOW_RING, WINDOW_RING, 2, 16), trim);
  ring.position.set(0, WINDOW_Y, WINDOW_Z);
  ring.rotation.x = -0.75;
  group.add(ring);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(WINDOW_RADIUS, WINDOW_RADIUS, 2.4, 16),
    new THREE.MeshStandardMaterial({
      color: 0x5b8cff,
      emissive: 0x2a4fb0,
      metalness: 0.2,
      roughness: 0.15,
    }),
  );
  glass.position.copy(ring.position);
  glass.rotation.copy(ring.rotation);
  group.add(glass);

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

  return { group, doors: bay.doors, signalLights, doorX, cradleX };
}
