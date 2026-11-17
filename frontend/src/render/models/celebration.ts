import * as THREE from 'three';
import { fireworkBurst } from '../calc/cinematic';
import { createLanderModel, type LanderModel } from './lander';
import { createGlowPoints, flatMaterial } from './materials';

/** The square at the heart of the city, where the lander lands (spec 8.2). */
export const PLAZA_RADIUS = 60;
/** The lander among the towers, large enough to be seen from above the square. */
export const LANDER_CITY_SCALE = 6;
export const PAD_RADIUS = 16;
export const PAD_TOP = 0.8;

const PAD_LIGHTS = 24;
const CROWD = 2600;
const CROWD_HEIGHT = 1.6;
const CROWD_SIZE = 1.5;
const CROWD_TWINKLE = 0.04;
const CROWD_COLORS = [0xfff1d0, 0xffd27a, 0xffffff, 0x9fd8ff, 0xffb0d8];

const BEAMS = 6;
const BEAM_RING = 90;
const BEAM_LENGTH = 900;
const BEAM_WIDTH = 34;
const BEAM_OPACITY = 0.07;

const SLOTS = 3;
const SPARKS = 140;
const SPARK_SIZE = 6;
/** A rocket climbs this long, then bursts and fades over the rest of its life. */
const RISE_MS = 500;
const LIFE_MS = 2600;
const SPARK_SPEED = 110;
const SPARK_FALL = 18;
const FIREWORK_SPREAD = 260;
const FIREWORK_LOW = 220;
const FIREWORK_HIGH = 360;
const FIREWORK_COLORS = [0xff5a5a, 0x5affb4, 0x6ab8ff, 0xffe05a, 0xff7ae0, 0xffffff];

/** A repeatable number from 0 to 1 for the n-th burst and one of its measures. */
function hash(n: number, salt: number): number {
  const value = Math.sin(n * 91.7 + salt * 47.3) * 43758.5453;
  return value - Math.floor(value);
}

export interface CelebrationModel {
  group: THREE.Group;
  lander: LanderModel;
  /** Moves the lander's feet to this height above the pad. */
  setLanderHeight(height: number): void;
  /** How many of the crowd's lights are on, from 0 to 1. */
  setCrowd(level: number): void;
  /** Points each searchlight at a spot in the world, or hides them with a level of 0. */
  aimSearchlights(level: number, at: (index: number) => THREE.Vector3): void;
  /** The fireworks of a shot this long into it, or none. */
  setFireworks(elapsedMs: number | null, everyMs: number): void;
  update(seconds: number): void;
}

/** The pad in the square, the crowd's lights, the searchlights and the fireworks (spec 8.2). */
export function createCelebrationModel(): CelebrationModel {
  const group = new THREE.Group();

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS + 1, PAD_TOP, 40).translate(
      0,
      PAD_TOP / 2,
      0,
    ),
    flatMaterial(0x6f7580),
  );
  group.add(pad);
  group.add(
    createGlowPoints(
      Array.from({ length: PAD_LIGHTS }, (_, i) => {
        const angle = (i / PAD_LIGHTS) * Math.PI * 2;
        return {
          position: [
            Math.cos(angle) * PAD_RADIUS,
            PAD_TOP + 0.3,
            Math.sin(angle) * PAD_RADIUS,
          ] as const,
          color: 0x7fe8ff,
          size: 2.4,
        };
      }),
    ),
  );

  const lander = createLanderModel();
  const holder = new THREE.Group();
  holder.scale.setScalar(LANDER_CITY_SCALE);
  holder.add(lander.group);
  group.add(holder);

  // The crowd is only light: lanterns and phones around the pad, with no human models.
  const crowd = createGlowPoints(
    Array.from({ length: CROWD }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const radius = PAD_RADIUS + 5 + Math.sqrt(Math.random()) * (PLAZA_RADIUS - PAD_RADIUS - 8);
      return {
        position: [Math.cos(angle) * radius, CROWD_HEIGHT, Math.sin(angle) * radius] as const,
        color: CROWD_COLORS[i % CROWD_COLORS.length]!,
        size: CROWD_SIZE,
      };
    }),
  );
  const crowdSizes = crowd.geometry.getAttribute('size') as THREE.BufferAttribute;
  group.add(crowd);
  let crowdLevel = 1;

  const beamGeometry = new THREE.ConeGeometry(BEAM_WIDTH, BEAM_LENGTH, 20, 1, true)
    .translate(0, -BEAM_LENGTH / 2, 0)
    .rotateX(-Math.PI / 2);
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xcfe4ff,
    transparent: true,
    opacity: BEAM_OPACITY,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beams = Array.from({ length: BEAMS }, (_, i) => {
    const angle = (i / BEAMS) * Math.PI * 2 + 0.3;
    const beam = new THREE.Mesh(beamGeometry, beamMaterial);
    beam.position.set(Math.cos(angle) * BEAM_RING, 2, Math.sin(angle) * BEAM_RING);
    group.add(beam);
    return beam;
  });

  const sparkPositions = new Float32Array(SLOTS * SPARKS * 3);
  const sparkColors = new Float32Array(SLOTS * SPARKS * 3);
  const directions = Array.from({ length: SPARKS }, () => new THREE.Vector3().randomDirection());
  const speeds = Array.from({ length: SPARKS }, () => 0.6 + Math.random() * 0.4);
  const sparkGeometry = new THREE.BufferGeometry();
  const sparkPosition = new THREE.BufferAttribute(sparkPositions, 3);
  const sparkColor = new THREE.BufferAttribute(sparkColors, 3);
  sparkGeometry.setAttribute('position', sparkPosition);
  sparkGeometry.setAttribute('color', sparkColor);
  const sparks = new THREE.Points(
    sparkGeometry,
    new THREE.PointsMaterial({
      size: SPARK_SIZE,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sparks.frustumCulled = false;
  group.add(sparks);
  const tint = new THREE.Color();

  const drawBurst = (slot: number, burst: number, ageMs: number) => {
    const base = slot * SPARKS;
    if (burst < 0 || ageMs >= LIFE_MS) {
      sparkColors.fill(0, base * 3, (base + SPARKS) * 3);
      return;
    }
    const x = (hash(burst, 1) - 0.5) * 2 * FIREWORK_SPREAD;
    const z = (hash(burst, 2) - 0.5) * 2 * FIREWORK_SPREAD;
    const y = FIREWORK_LOW + hash(burst, 3) * (FIREWORK_HIGH - FIREWORK_LOW);
    tint.setHex(FIREWORK_COLORS[Math.floor(hash(burst, 4) * FIREWORK_COLORS.length)]!);
    for (let i = 0; i < SPARKS; i++) {
      const at = (base + i) * 3;
      if (ageMs < RISE_MS) {
        // One rocket climbing: every spark rides it, dim.
        const k = ageMs / RISE_MS;
        sparkPositions.set([x, y * k, z], at);
        sparkColors.set([0.5, 0.45, 0.35], at);
        continue;
      }
      const t = (ageMs - RISE_MS) / 1000;
      const reach = SPARK_SPEED * speeds[i]! * (1 - Math.exp(-t * 2)) * 0.6;
      const d = directions[i]!;
      sparkPositions.set(
        [x + d.x * reach, y + d.y * reach - SPARK_FALL * t * t, z + d.z * reach],
        at,
      );
      const fade = (1 - (ageMs - RISE_MS) / (LIFE_MS - RISE_MS)) ** 2;
      sparkColors.set([tint.r * fade, tint.g * fade, tint.b * fade], at);
    }
  };

  return {
    group,
    lander,
    setLanderHeight(height) {
      holder.position.y = PAD_TOP + height;
    },
    setCrowd(level) {
      crowdLevel = level;
      crowd.visible = level > 0;
    },
    aimSearchlights(level, at) {
      beamMaterial.opacity = BEAM_OPACITY * level;
      beams.forEach((beam, i) => {
        beam.visible = level > 0;
        if (level > 0) beam.lookAt(at(i));
      });
    },
    setFireworks(elapsedMs, everyMs) {
      sparks.visible = elapsedMs !== null;
      if (elapsedMs === null) return;
      const { index, ageMs } = fireworkBurst(elapsedMs, everyMs);
      for (let slot = 0; slot < SLOTS; slot++) {
        drawBurst(slot, index - slot, ageMs + slot * everyMs);
      }
      sparkPosition.needsUpdate = true;
      sparkColor.needsUpdate = true;
    },
    update() {
      if (!crowd.visible) return;
      for (let i = 0; i < CROWD; i++) {
        if (Math.random() < CROWD_TWINKLE) {
          crowdSizes.setX(i, CROWD_SIZE * crowdLevel * (0.5 + Math.random()));
        }
      }
      crowdSizes.needsUpdate = true;
    },
  };
}
