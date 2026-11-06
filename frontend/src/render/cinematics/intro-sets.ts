import * as THREE from 'three';
import type { LevelConfig, MineralKind } from '../../content/types';
import { smoothstep } from '../calc/camera';
import { createMineralModel } from '../models/minerals';
import { createMothershipModel } from '../models/mothership';
import { createPlanetModel } from '../models/planet';
import { createSleepChamberModel } from '../models/sleep-chamber';
import { addLights, addStars, aim, between, type CinematicSet } from './set';

const DEPARTURE_DISTANCE = 1500;
const EARTH_SPIN = 0.01;

/** The ship leaves Earth, seen from behind it. It has no exhaust flame (spec 8). */
export function createDepartureSet(earth: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  addLights(scene);

  const planet = createPlanetModel(earth, planetDetail);
  planet.group.position.set(-260, -earth.radius - 230, 260);
  scene.add(planet.group);

  const ship = createMothershipModel();
  scene.add(ship.group);

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ progress, seconds, camera }) {
      planet.group.rotateY(seconds * EARTH_SPIN);
      const k = progress * progress;
      ship.group.position.set(0, 90 * k, DEPARTURE_DISTANCE * k);
      aim(camera, between([-170, 60, -290], [-150, 30, -320], progress), [0, 50, 400 * k + 60]);
    },
  };
}

const MINERAL_SPIN = 0.5;
/** To one side, so that it does not sit behind the paragraph. */
const MINERAL_SIDE = 2.4;
const PLANET_BEHIND = 2600;

/** A mineral of the game, close to the camera, with a world behind it. */
export function createMineralSet(
  kind: MineralKind,
  world: LevelConfig,
  planetDetail: number,
): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  addLights(scene);

  const { group: mineral } = createMineralModel(kind);
  mineral.position.x = MINERAL_SIDE;
  scene.add(mineral);

  const planet = createPlanetModel(world, planetDetail);
  planet.group.position.set(-700, -500, -PLANET_BEHIND);
  scene.add(planet.group);

  return {
    scene,
    near: 0.2,
    far: 30000,
    draw({ progress, seconds, camera }) {
      mineral.rotation.y += seconds * MINERAL_SPIN;
      mineral.position.y = 0.1 * Math.sin(progress * Math.PI * 2);
      aim(camera, between([1.5, 1.2, 8], [0.8, 0.5, 5.2], smoothstep(progress, 0, 1)), [0, 0.3, 0]);
    },
  };
}

const BREATH_PERIOD = 4.5;
const LAMP = new THREE.Color(0x66e0ff);

/** The deep-sleep chamber, with the window at the far end. */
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
    draw({ progress, seconds, camera }) {
      chamber.update(seconds);
      breath += seconds;
      const level = 0.55 + 0.45 * Math.sin((breath / BREATH_PERIOD) * Math.PI * 2);
      chamber.lamp.color.copy(LAMP).multiplyScalar(0.35 + level * 0.65);
      glow.intensity = 8 + level * 8;
      aim(
        camera,
        between([1.3, 3.5, 6.4], [0.5, 2.9, 5.4], smoothstep(progress, 0, 1)),
        [0, 0.9, 0.9],
      );
    },
  };
}
