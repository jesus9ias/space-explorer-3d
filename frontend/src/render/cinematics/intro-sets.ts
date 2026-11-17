import * as THREE from 'three';
import type { LevelConfig, MineralKind } from '../../content/types';
import { smoothstep } from '../calc/camera';
import { arrivalPath, departurePath } from '../calc/cinematic';
import { createGlowPoints } from '../models/materials';
import { createMineralModel } from '../models/minerals';
import { createMothershipModel } from '../models/mothership';
import { createNightLights } from '../models/night-lights';
import { createAsteroidGeometries } from '../models/obstacles';
import { createPlanetModel } from '../models/planet';
import { createSleepChamberModel } from '../models/sleep-chamber';
import { addStars, aim, between, type CinematicSet } from './set';

const EARTH_SPIN = 0.01;
/** Earth sits below and ahead, so that it fills the bottom of the picture as the camera turns. */
const EARTH_CENTER: readonly [number, number] = [150, 250];
const EARTH_BELOW = 200;
/** On the way home Earth lies ahead of the ship, on the other side of the camera (spec 8.2). */
const EARTH_AHEAD = -250;
/** How far past the edge of the day the cities still show their lights. */
const NIGHT_EDGE = 0.05;

export interface DepartureOptions {
  /** The way home: the same framing the other way, toward an Earth lit across its night side. */
  arriving?: boolean;
}

/**
 * The ship passes close by the camera and leaves Earth behind. The sun lights it from the
 * camera's side and Earth's blue from below, and it has no exhaust flame (spec 8).
 */
export function createDepartureSet(
  earth: LevelConfig,
  planetDetail: number,
  { arriving = false }: DepartureOptions = {},
): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  scene.add(new THREE.HemisphereLight(0x7fa0d8, 0x0a1a40, 0.5));
  // The sun from the camera's side and ahead, so that the ship's flank is lit as it passes and
  // Earth's terminator crosses the bottom of the picture.
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
  sun.position.set(-0.7, 0.5, 0.5);
  scene.add(sun);
  const earthshine = new THREE.DirectionalLight(0x4a7fe0, 1.1);
  earthshine.position.set(0.2, -1, 0.3);
  scene.add(earthshine);

  const planet = createPlanetModel(earth, planetDetail);
  planet.group.position.set(
    EARTH_CENTER[0],
    -earth.radius - EARTH_BELOW,
    arriving ? EARTH_AHEAD : EARTH_CENTER[1],
  );
  scene.add(planet.group);

  if (arriving) {
    // Every city on the night side is lit: the side away from the sun, seen in the world.
    const toSun = sun.position.clone().normalize();
    const facing = new THREE.Vector3();
    const lights = createNightLights(
      earth,
      (direction) =>
        facing.copy(direction).applyQuaternion(planet.group.quaternion).dot(toSun) < NIGHT_EDGE,
    );
    lights.setLevels(() => 1);
    planet.group.add(lights.points);
  }

  const ship = createMothershipModel();
  // Home is the other way, so the ship's nose looks toward -Z.
  if (arriving) ship.group.rotation.y = Math.PI;
  scene.add(ship.group);

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ progress, seconds, camera }) {
      planet.group.rotateY(seconds * EARTH_SPIN);
      ship.update(seconds);
      const path = arriving ? arrivalPath(progress) : departurePath(progress);
      ship.group.position.set(...path.ship);
      aim(camera, path.camera, path.look);
    },
  };
}

const MINERAL_SPIN = 0.35;
/** To one side, so that it does not sit behind the paragraph. */
const MINERAL_SIDE = 2.4;
const PLANET_BEHIND = 2600;
const ROCK_LIFT = -1.05;
const ROCK_SCALE: readonly [number, number, number] = [1.35, 0.85, 1.2];
const GLINT_COUNT = 14;
const GLINT_NEAR = 1.5;
const GLINT_FAR = 2.3;
const GLINT_SIZE = 0.32;
const GLINT_SPIN = -0.2;
const GLINT_TWINKLE = 3;
const GLOW_PERIOD = 2.2;
const GLOW_LOW = 0.12;
const GLOW_HIGH = 0.5;

/** A mineral of the game in a fragment of rock, close to the camera, with a world behind it. */
export function createMineralSet(
  kind: MineralKind,
  world: LevelConfig,
  planetDetail: number,
): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  scene.add(new THREE.HemisphereLight(0x9fb4d8, 0x20242e, 0.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2);
  sun.position.set(-0.7, 0.75, 0.55);
  scene.add(sun);
  // A key light close to the crystal, and a rim from behind, so that its facets catch.
  const key = new THREE.PointLight(0xd8ffe0, 30, 14, 1.8);
  key.position.set(MINERAL_SIDE + 2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88ffcc, 1.6);
  rim.position.set(-1, 0.6, -1);
  scene.add(rim);

  const holder = new THREE.Group();
  holder.position.x = MINERAL_SIDE;
  scene.add(holder);
  const { group: mineral, shapes } = createMineralModel(kind);
  holder.add(mineral);
  const rock = new THREE.Mesh(
    createAsteroidGeometries(1)[0]!,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  rock.scale.set(...ROCK_SCALE);
  rock.position.y = ROCK_LIFT;
  holder.add(rock);

  const glints = createGlowPoints(
    Array.from({ length: GLINT_COUNT }, () => {
      const direction = new THREE.Vector3().randomDirection();
      direction.multiplyScalar(GLINT_NEAR + Math.random() * (GLINT_FAR - GLINT_NEAR));
      return {
        position: [direction.x, direction.y, direction.z] as const,
        color: 0xc8ffd8,
        size: GLINT_SIZE,
      };
    }),
  );
  const glintSizes = glints.geometry.getAttribute('size') as THREE.BufferAttribute;
  holder.add(glints);

  const planet = createPlanetModel(world, planetDetail);
  planet.group.position.set(-700, -500, -PLANET_BEHIND);
  scene.add(planet.group);

  const crystal = shapes[0]!.material as THREE.MeshStandardMaterial;
  let time = 0;
  return {
    scene,
    near: 0.2,
    far: 30000,
    draw({ progress, seconds, camera }) {
      time += seconds;
      holder.rotation.y += seconds * MINERAL_SPIN;
      holder.position.y = 0.1 * Math.sin(progress * Math.PI * 2);
      glints.rotation.y += seconds * GLINT_SPIN;
      for (let i = 0; i < GLINT_COUNT; i++) {
        glintSizes.setX(i, GLINT_SIZE * (0.4 + 0.6 * Math.abs(Math.sin(time * GLINT_TWINKLE + i))));
      }
      glintSizes.needsUpdate = true;
      const breath = 0.5 + 0.5 * Math.sin((time / GLOW_PERIOD) * Math.PI * 2);
      crystal.emissiveIntensity = GLOW_LOW + (GLOW_HIGH - GLOW_LOW) * breath;
      aim(camera, between([1.8, 1.5, 9.5], [1.0, 0.7, 6.2], smoothstep(progress, 0, 1)), [
        MINERAL_SIDE * 0.35,
        0.2,
        0,
      ]);
    },
  };
}

const BREATH_PERIOD = 4.5;
/** On the way home the sleeper breathes slower and calmer (spec 8.2). */
const HOME_BREATH_PERIOD = 7;
const LAMP = new THREE.Color(0x66e0ff);

/** The deep-sleep chamber, with the window at the far end and a planet going past it. */
export function createSleepSet(): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x20242e, 1.1));
  const glow = new THREE.PointLight(0x66e0ff, 14, 9, 1.6);
  glow.position.set(0, 2.2, 1.4);
  scene.add(glow);

  const chamber = createSleepChamberModel();
  scene.add(chamber.group);

  let breath = 0;
  return {
    scene,
    near: 0.1,
    far: 100,
    draw({ shot, progress, seconds, camera }) {
      chamber.update(seconds);
      chamber.setPassing(progress);
      breath += seconds;
      const period = shot === 'final-sleep' ? HOME_BREATH_PERIOD : BREATH_PERIOD;
      const level = 0.55 + 0.45 * Math.sin((breath / period) * Math.PI * 2);
      chamber.lamp.color.copy(LAMP).multiplyScalar(0.35 + level * 0.65);
      chamber.setBreath(level);
      glow.intensity = 8 + level * 8;
      aim(
        camera,
        between([1.3, 3.5, 6.4], [0.5, 2.9, 5.4], smoothstep(progress, 0, 1)),
        [0, 0.9, 0.9],
      );
    },
  };
}
