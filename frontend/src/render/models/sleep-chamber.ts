import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { flatMaterial } from './materials';

export interface SleepChamberModel {
  group: THREE.Group;
  /** The lamp of the capsule, which breathes with whoever sleeps in it. */
  lamp: THREE.MeshBasicMaterial;
  /** The planet seen through the window. */
  passingPlanet: THREE.Object3D;
  /** Moves the planet past the window, from its right edge, 0, to its left edge, 1. */
  setPassing(progress: number): void;
  /** The sleeper's chest rises with the lamp: 0 is breathed out, 1 breathed in. */
  setBreath(level: number): void;
  /** Moves the stars past the window and the dust through the air. */
  update(seconds: number): void;
}

const ROOM_WIDTH = 8;
const ROOM_HEIGHT = 5;
const ROOM_LENGTH = 14;
const RIB_STEP = 2.5;
const CAPSULE_SPACING = 3.2;
const CAPSULE_Z = 1.4;
const WINDOW_Z = -ROOM_LENGTH / 2;
const WINDOW_WIDTH = 5.6;
const WINDOW_HEIGHT = 2.6;
const WINDOW_Y = 2.6;
const WINDOW_FRAME = 0.18;
const STAR_COUNT = 120;
const STAR_SPEED = 3;
const PLANET_RADIUS = 0.95;
const PLANET_SPIN = 0.15;

const CONSOLE_Z = 2.4;
/** Beside its capsule, in the gap before the next one. */
const CONSOLE_X = 1.3;
const CONSOLE_HEIGHT = 1.1;
const SCREEN_WIDTH = 0.72;
const SCREEN_HEIGHT = 0.44;
const SCREEN_TILT = -0.5;
const PULSE_POINTS = 48;
/** How many sweeps of the pulse line go by each second. */
const PULSE_SPEED = 0.5;

const LAMP_CONE_RADIUS = 1.7;
const LAMP_CONE_HEIGHT = 4.6;
const LAMP_CONE_Z = [-3.5, 0, 3.5];
const DUST_COUNT = 180;
const DUST_SIZE = 0.035;
const DUST_FALL = 0.05;
const DUST_SWAY = 0.08;
const PIPE_RADIUS = 0.08;
const PIPE_HEIGHTS = [1.2, 1.55];
const BREATH_RISE = 0.07;

const PULSE_VERTEX = `
  attribute float along;
  varying float vAlong;
  void main() {
    vAlong = along;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// A bright head sweeps along the line and leaves a fading tail behind it.
const PULSE_FRAGMENT = `
  uniform float sweep;
  varying float vAlong;
  void main() {
    float behind = fract(sweep - vAlong);
    float level = 0.12 + pow(1.0 - behind, 5.0);
    gl_FragColor = vec4(vec3(0.43, 0.95, 0.69) * level, 1.0);
  }`;

/** The shape of one pulse, flat with a spike up and a dip down, over the width of a screen. */
function pulseShape(u: number): number {
  if (u < 0.35 || u > 0.62) return 0;
  if (u < 0.45) return (u - 0.35) * 10 * 0.42;
  if (u < 0.52) return 0.42 - (u - 0.45) * 10 * 0.42 * 1.5;
  return -0.21 + (u - 0.52) * 10 * 0.21;
}

interface Capsule {
  group: THREE.Group;
  lamp: THREE.MeshBasicMaterial;
  chest: THREE.Mesh | null;
}

function createCapsule(occupied: boolean): Capsule {
  const group = new THREE.Group();
  const steel = flatMaterial(0x59626f, { emissive: 0x20262e, metalness: 0.5 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0x66e0ff });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 3.4), steel);
  base.position.y = 0.35;
  group.add(base);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.08, 3.1), lamp);
  strip.position.y = 0.62;
  group.add(strip);

  let chest: THREE.Mesh | null = null;
  if (occupied) {
    const suit = flatMaterial(0xc8cede, { emissive: 0x141a24 });
    const limb = (radius: number, length: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, length, 4, 8).rotateX(Math.PI / 2),
        suit,
      );
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    chest = limb(0.3, 0.9, 0, 0.98, 0.25);
    limb(0.11, 0.95, 0.4, 0.9, 0.2);
    limb(0.11, 0.95, -0.4, 0.9, 0.2);
    limb(0.13, 0.9, 0.15, 0.88, -0.95);
    limb(0.13, 0.9, -0.15, 0.88, -0.95);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 8),
      flatMaterial(0xd8b89a, { emissive: 0x241a14 }),
    );
    head.position.set(0, 1.02, 1.05);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.1, 0.2),
      flatMaterial(0x101418, { metalness: 0.6, roughness: 0.3 }),
    );
    visor.position.set(0, 1.08, 1.18);
    group.add(head, visor);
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

  return { group, lamp, chest };
}

/** A pedestal with a tilted screen, whose pulse line is drawn separately for all consoles. */
function createConsole(steel: THREE.Material, dark: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.6, CONSOLE_HEIGHT, 0.4), steel);
  pedestal.position.y = CONSOLE_HEIGHT / 2;
  group.add(pedestal);
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(SCREEN_WIDTH + 0.1, SCREEN_HEIGHT + 0.1, 0.06),
    dark,
  );
  screen.position.set(0, CONSOLE_HEIGHT + 0.2, 0);
  screen.rotation.x = SCREEN_TILT;
  group.add(screen);
  return group;
}

/** The room where the explorer sleeps through the journey, with the bay's materials. */
export function createSleepChamberModel(): SleepChamberModel {
  const group = new THREE.Group();
  const hull = flatMaterial(0x39414d, { emissive: 0x1b2028, metalness: 0.4, side: THREE.BackSide });
  const ribs = flatMaterial(0x59626f, { emissive: 0x20262e, metalness: 0.5 });
  const dark = flatMaterial(0x14171c);
  const strip = new THREE.MeshBasicMaterial({ color: 0xbfe3ff });

  const room = new THREE.Mesh(new THREE.BoxGeometry(ROOM_WIDTH, ROOM_HEIGHT, ROOM_LENGTH), hull);
  room.position.y = ROOM_HEIGHT / 2;
  group.add(room);

  const ribParts: THREE.BufferGeometry[] = [];
  for (let z = -ROOM_LENGTH / 2 + RIB_STEP; z < ROOM_LENGTH / 2; z += RIB_STEP) {
    for (const side of [-1, 1]) {
      ribParts.push(
        new THREE.BoxGeometry(0.2, ROOM_HEIGHT, 0.3).translate(
          (side * ROOM_WIDTH) / 2 - side * 0.1,
          ROOM_HEIGHT / 2,
          z,
        ),
      );
    }
    ribParts.push(new THREE.BoxGeometry(ROOM_WIDTH, 0.15, 0.3).translate(0, ROOM_HEIGHT - 0.08, z));
  }
  // Pipes along both walls, behind the ribs.
  for (const side of [-1, 1]) {
    for (const y of PIPE_HEIGHTS) {
      ribParts.push(
        new THREE.CylinderGeometry(PIPE_RADIUS, PIPE_RADIUS, ROOM_LENGTH, 8)
          .rotateX(Math.PI / 2)
          .translate(side * (ROOM_WIDTH / 2 - 0.3), y, 0),
      );
    }
  }
  // The frame of the window.
  const frameX = WINDOW_WIDTH / 2 + WINDOW_FRAME / 2;
  const frameY = WINDOW_HEIGHT / 2 + WINDOW_FRAME / 2;
  for (const side of [-1, 1]) {
    ribParts.push(
      new THREE.BoxGeometry(WINDOW_FRAME, WINDOW_HEIGHT + WINDOW_FRAME * 2, 0.25).translate(
        side * frameX,
        WINDOW_Y,
        WINDOW_Z + 0.1,
      ),
      new THREE.BoxGeometry(WINDOW_WIDTH, WINDOW_FRAME, 0.25).translate(
        0,
        WINDOW_Y + side * frameY,
        WINDOW_Z + 0.1,
      ),
    );
  }
  group.add(new THREE.Mesh(mergeGeometries(ribParts), ribs));

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, ROOM_LENGTH), strip);
  ceiling.position.set(0, ROOM_HEIGHT - 0.02, 0);
  group.add(ceiling);

  // Cones of light under the ceiling strip, with the dust showing in them.
  const coneMaterial = new THREE.MeshBasicMaterial({
    color: 0x66e0ff,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const z of LAMP_CONE_Z) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(LAMP_CONE_RADIUS, LAMP_CONE_HEIGHT, 16, 1, true),
      coneMaterial,
    );
    cone.position.set(0, ROOM_HEIGHT - LAMP_CONE_HEIGHT / 2, z);
    group.add(cone);
  }

  // Three capsules, and only the one in the middle is in use. A console stands by each.
  const consoleSteel = flatMaterial(0x79828e, { emissive: 0x262b33, metalness: 0.5 });
  const capsules = [-1, 0, 1].map((slot) => {
    const capsule = createCapsule(slot === 0);
    capsule.group.position.set(slot * CAPSULE_SPACING, 0, CAPSULE_Z);
    group.add(capsule.group);
    const console = createConsole(consoleSteel, dark);
    console.position.set(slot * CAPSULE_SPACING + CONSOLE_X, 0, CONSOLE_Z);
    group.add(console);
    return capsule;
  });

  // The pulse lines of the three screens, as one set of segments.
  const pulsePositions: number[] = [];
  const pulseAlong: number[] = [];
  const screenCenter = new THREE.Vector3(0, CONSOLE_HEIGHT + 0.2, CONSOLE_Z + 0.04);
  const tilt = new THREE.Matrix4().makeRotationX(SCREEN_TILT);
  const point = new THREE.Vector3();
  for (const slot of [-1, 0, 1]) {
    for (let i = 0; i < PULSE_POINTS; i++) {
      for (const end of [i, i + 1]) {
        const u = end / PULSE_POINTS;
        point.set((u - 0.5) * SCREEN_WIDTH, pulseShape(u) * SCREEN_HEIGHT, 0.05);
        point.applyMatrix4(tilt).add(screenCenter);
        pulsePositions.push(point.x + slot * CAPSULE_SPACING + CONSOLE_X, point.y, point.z);
        pulseAlong.push(u);
      }
    }
  }
  const pulseGeometry = new THREE.BufferGeometry();
  pulseGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pulsePositions, 3));
  pulseGeometry.setAttribute('along', new THREE.Float32BufferAttribute(pulseAlong, 1));
  const sweep = { value: 0 };
  group.add(
    new THREE.LineSegments(
      pulseGeometry,
      new THREE.ShaderMaterial({
        uniforms: { sweep },
        vertexShader: PULSE_VERTEX,
        fragmentShader: PULSE_FRAGMENT,
      }),
    ),
  );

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

  // A planet going past the window, cut off at the window's edges. Needs local clipping on.
  const windowClip = [
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), WINDOW_WIDTH / 2),
    new THREE.Plane(new THREE.Vector3(1, 0, 0), WINDOW_WIDTH / 2),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), WINDOW_Y + WINDOW_HEIGHT / 2),
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -(WINDOW_Y - WINDOW_HEIGHT / 2)),
  ];
  const passingPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET_RADIUS, 24, 16),
    new THREE.MeshStandardMaterial({
      color: 0xd9955a,
      emissive: 0x3a2210,
      roughness: 0.9,
      clippingPlanes: windowClip,
    }),
  );
  passingPlanet.position.set(0, WINDOW_Y - 0.2, WINDOW_Z + 0.08);
  group.add(passingPlanet);
  const passingEdge = WINDOW_WIDTH / 2 + PLANET_RADIUS;

  // Dust drifting through the air of the room.
  const dustPositions = new Float32Array(DUST_COUNT * 3);
  const dustPhases = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPositions.set(
      [
        (Math.random() - 0.5) * (ROOM_WIDTH - 1),
        0.3 + Math.random() * (ROOM_HEIGHT - 0.6),
        (Math.random() - 0.5) * (ROOM_LENGTH - 1),
      ],
      i * 3,
    );
    dustPhases[i] = Math.random() * Math.PI * 2;
  }
  const dustPosition = new THREE.BufferAttribute(dustPositions, 3);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', dustPosition);
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xbfe3ff,
      size: DUST_SIZE,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  dust.frustumCulled = false;
  group.add(dust);

  const chest = capsules[1]!.chest;
  let time = 0;
  return {
    group,
    lamp: capsules[1]!.lamp,
    passingPlanet,
    setPassing(progress) {
      passingPlanet.position.x = passingEdge * (1 - 2 * progress);
    },
    setBreath(level) {
      if (chest) chest.scale.set(1 + BREATH_RISE * level, 1 + BREATH_RISE * level, 1);
    },
    update(seconds) {
      time += seconds;
      for (let i = 0; i < STAR_COUNT; i++) {
        const x = position.getX(i) - speeds[i]! * seconds;
        position.setX(i, x < -WINDOW_WIDTH / 2 ? x + WINDOW_WIDTH : x);
      }
      position.needsUpdate = true;
      passingPlanet.rotation.y += seconds * PLANET_SPIN;
      sweep.value = (time * PULSE_SPEED) % 1;
      for (let i = 0; i < DUST_COUNT; i++) {
        const phase = dustPhases[i]!;
        let y = dustPosition.getY(i) - DUST_FALL * seconds;
        if (y < 0.2) y += ROOM_HEIGHT - 0.6;
        dustPosition.setXYZ(
          i,
          dustPosition.getX(i) + Math.sin(time * 0.7 + phase) * DUST_SWAY * seconds,
          y,
          dustPosition.getZ(i) + Math.cos(time * 0.5 + phase) * DUST_SWAY * seconds,
        );
      }
      dustPosition.needsUpdate = true;
    },
  };
}
