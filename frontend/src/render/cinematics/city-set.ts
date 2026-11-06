import * as THREE from 'three';
import { smoothstep } from '../calc/camera';
import { blackoutAt, relightAt } from '../calc/cinematic';
import { createCityModel } from '../models/city';
import { aim, between, type CinematicSet } from './set';

/** The city of the story: lit at dusk, dark in the crisis, and coming back in the ending. */
export function createCitySet(): CinematicSet {
  const scene = new THREE.Scene();
  const city = createCityModel();
  scene.add(city.group);

  return {
    scene,
    near: 1,
    far: 4000,
    draw({ shot, progress, seconds, camera }) {
      city.update(seconds);
      const k = smoothstep(progress, 0, 1);
      switch (shot) {
        case 'intro-city':
          city.setDarkness(0);
          aim(
            camera,
            between([60, 460, 760], [120, 130, 600], k),
            between([0, 40, 0], [0, 110, 0], k),
          );
          return;
        case 'intro-blackout':
          city.setDarkness(blackoutAt(progress));
          aim(camera, between([120, 130, 600], [-110, 96, 560], k), [0, 104, 0]);
          return;
        case 'outro-earth':
          city.setDarkness(relightAt(progress));
          aim(camera, between([-170, 90, 590], [-70, 110, 540], k), [0, 104, 0]);
          return;
        default:
      }
    },
  };
}
