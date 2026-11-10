import * as THREE from 'three';
import { smoothstep } from '../calc/camera';
import { blackoutAt, relightDarkness } from '../calc/cinematic';
import { createCityModel } from '../models/city';
import { aim, between, type CinematicSet } from './set';

/** The city of the story: lit at dusk, dark in the crisis, and lit again at the end. */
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
          // It ends where the blackout starts, because the two are one continuous shot (spec 8).
          aim(
            camera,
            between([60, 460, 760], [120, 130, 600], k),
            between([0, 40, 0], [0, 104, 0], k),
          );
          return;
        case 'intro-blackout':
          city.setDarkness(blackoutAt(progress));
          aim(camera, between([120, 130, 600], [-110, 96, 560], k), [0, 104, 0]);
          return;
        case 'outro-relight':
          // The way the blackout went, backwards, as the camera rises over the city.
          city.setDarkness(relightDarkness(progress));
          aim(
            camera,
            between([-110, 96, 560], [90, 360, 780], k),
            between([0, 104, 0], [0, 60, 0], k),
          );
          return;
        default:
      }
    },
  };
}
