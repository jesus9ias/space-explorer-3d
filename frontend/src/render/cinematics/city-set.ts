import * as THREE from 'three';
import { FIREWORK_EVERY_MS, SHOTS } from '../../content/cinematics';
import { smoothstep } from '../calc/camera';
import { blackoutAt, relightDarkness } from '../calc/cinematic';
import { createCelebrationModel, PLAZA_RADIUS } from '../models/celebration';
import { createCityModel } from '../models/city';
import { aim, between, type CinematicSet } from './set';

export interface CitySetOptions {
  /** The city of the final ending: a square, the lander, the crowd and the fireworks (spec 8.2). */
  celebration?: boolean;
}

/** Where the lander starts its way down over the square. */
const LANDING_FROM = 320;
const LANDING_DOWN = 0.85;
/** The searchlights sweep the sky this high above the city. */
const SWEEP_HEIGHT = 700;
const SWEEP_REACH = 380;
const SWEEP_RATE = 0.35;
/** The festival turns slowly around the city, from above. */
const FESTIVAL_RADIUS = 600;
const FESTIVAL_HEIGHT = 320;
const FESTIVAL_FROM = 0.6;
const FESTIVAL_TURN = 0.9;
const QUIET_STARS = 0.9;
const WELCOME_FROM: readonly [number, number, number] = [28, 5, 34];
const WELCOME_ABOVE: readonly [number, number, number] = [10, 320, 20];
const WELCOME_TO: readonly [number, number, number] = [60, 460, 760];
const WELCOME_ACROSS: readonly [number, number, number] = [0, 180, -500];

/** The city of the story: lit at dusk, dark in the crisis, lit again, and in the end celebrating. */
export function createCitySet({
  celebration: celebrating = false,
}: CitySetOptions = {}): CinematicSet {
  const scene = new THREE.Scene();
  const city = createCityModel(celebrating ? { plaza: PLAZA_RADIUS } : {});
  scene.add(city.group);

  const party = celebrating ? createCelebrationModel() : null;
  if (party) {
    scene.add(party.group);
    // A light of its own, so that the lander and the pad read against the dark square.
    const lamp = new THREE.PointLight(0xffe2b8, 900, 160, 2);
    lamp.position.set(0, 60, 30);
    scene.add(lamp, new THREE.HemisphereLight(0x5a6c90, 0x101018, 0.5));
  }
  let time = 0;
  const target = new THREE.Vector3();
  const sweep = (i: number) =>
    target.set(
      Math.cos(time * SWEEP_RATE + i * 1.7) * SWEEP_REACH,
      SWEEP_HEIGHT,
      Math.sin(time * SWEEP_RATE * 0.8 + i * 2.3) * SWEEP_REACH,
    );

  return {
    scene,
    near: 1,
    far: 4000,
    draw({ shot, progress, seconds, camera }) {
      city.update(seconds);
      time += seconds;
      party?.update(seconds);
      const k = smoothstep(progress, 0, 1);
      const elapsedMs = progress * SHOTS[shot].durationMs;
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
        case 'final-landing': {
          // Down from the night sky on its engine, crossed by the searchlights, onto the pad.
          city.setDarkness(0);
          city.setSky(1, 0.15);
          const down = smoothstep(progress, 0, LANDING_DOWN);
          const height = LANDING_FROM * (1 - down);
          party!.setLanderHeight(height);
          const thrust = down < 1 ? 0.6 : 0;
          party!.lander.flame.visible = thrust > 0;
          party!.lander.flame.scale.y = 0.5 + thrust * 1.6;
          party!.lander.light.intensity = thrust * 4;
          party!.setCrowd(1);
          party!.aimSearchlights(1, () => target.set(0, height + 10, 0));
          party!.setFireworks(null, FIREWORK_EVERY_MS);
          aim(
            camera,
            between([34, 6, 40], [28, 5, 34], k),
            between([0, LANDING_FROM * 0.6, 0], [0, 12, 0], smoothstep(progress, 0, 0.9)),
          );
          return;
        }
        case 'final-welcome':
          // Up from the square over the city, as the intro came down over it.
          city.setDarkness(0);
          city.setSky(1, 0.15);
          party!.setLanderHeight(0);
          party!.lander.flame.visible = false;
          party!.lander.light.intensity = 0;
          party!.setCrowd(1);
          party!.aimSearchlights(1, sweep);
          party!.setFireworks(elapsedMs, FIREWORK_EVERY_MS);
          // Straight up over the square first, clear of the towers around it, and then out.
          aim(
            camera,
            between(
              between(WELCOME_FROM, WELCOME_ABOVE, smoothstep(progress, 0, 0.55)),
              WELCOME_TO,
              smoothstep(progress, 0.45, 1),
            ),
            // From the lander out across the city, never straight down at the square.
            between(
              between([0, 12, 0], WELCOME_ACROSS, smoothstep(progress, 0.1, 0.5)),
              [0, 140, 0],
              smoothstep(progress, 0.5, 1),
            ),
          );
          return;
        case 'final-festival': {
          // Wide and slow, turning around the city, under the credits.
          city.setDarkness(0);
          city.setSky(1, 0.15);
          party!.setCrowd(1);
          party!.aimSearchlights(1, sweep);
          party!.setFireworks(elapsedMs, FIREWORK_EVERY_MS);
          const angle = FESTIVAL_FROM + progress * FESTIVAL_TURN;
          aim(
            camera,
            [Math.sin(angle) * FESTIVAL_RADIUS, FESTIVAL_HEIGHT, Math.cos(angle) * FESTIVAL_RADIUS],
            [0, 120, 0],
          );
          return;
        }
        case 'final-quiet':
          // Later that night: the square empty but for the lander, and up to the stars.
          city.setDarkness(0);
          city.setSky(1, QUIET_STARS * smoothstep(progress, 0.15, 0.7));
          party!.setLanderHeight(0);
          party!.setCrowd(0);
          party!.aimSearchlights(0, sweep);
          party!.setFireworks(null, FIREWORK_EVERY_MS);
          aim(
            camera,
            between([34, 5, 40], [30, 7, 36], k),
            between([0, 8, 0], [-260, 1400, -900], smoothstep(progress, 0.15, 0.9)),
          );
          return;
        default:
      }
    },
  };
}
