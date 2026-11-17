import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { smoothstep } from '../calc/camera';
import { lightLevel } from '../calc/cinematic';
import { createNightLights } from '../models/night-lights';
import { createPlanetModel } from '../models/planet';
import { addStars, aim, between, type CinematicSet } from './set';

/** Only the side away from the sun shows its lights. */
const NIGHT_FROM = -0.08;
const EARTH_SPIN = 0.004;

/** Earth from space, with its sun to one side, as the lights of its cities come back on. */
export function createEarthSet(earth: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  scene.add(new THREE.HemisphereLight(0x5a6c90, 0x05070c, 0.12));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.6);
  sun.position.set(1, 0.25, 0.1);
  scene.add(sun);

  const planet = createPlanetModel(earth, planetDetail);
  scene.add(planet.group);

  // The lights stand on land on the night side, so they turn with the planet.
  const lights = createNightLights(earth, (direction) => direction.x <= NIGHT_FROM);
  planet.group.add(lights.points);

  const { radius } = earth;
  return {
    scene,
    near: 1,
    far: 30000,
    draw({ progress, seconds, camera }) {
      planet.group.rotateY(seconds * EARTH_SPIN);
      lights.setLevels((threshold) => lightLevel(progress, threshold));
      // Over the night side, with the edge of the day at the right of the picture.
      aim(
        camera,
        between(
          [-radius * 1.5, radius * 0.55, radius * 2.1],
          [-radius * 1.25, radius * 0.4, radius * 1.85],
          smoothstep(progress, 0, 1),
        ),
        [-radius * 0.25, 0, 0],
      );
    },
  };
}
