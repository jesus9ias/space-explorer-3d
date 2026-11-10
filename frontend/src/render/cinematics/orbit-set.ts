import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { smoothstep } from '../calc/camera';
import { landerExit, signalGreens } from '../calc/cinematic';
import { createLanderModel } from '../models/lander';
import { createMothershipModel } from '../models/mothership';
import { createPlanetModel } from '../models/planet';
import { addLights, addStars, aim, between, type CinematicSet } from './set';

const SIGNAL_RED = 0xff2a1a;
const SIGNAL_GREEN = 0x35ff6a;
const SIGNAL_RED_LEVEL = 1.2;
const SIGNAL_GREEN_LEVEL = 3;

/** The lander's feet are its origin, and this is how far above them its middle is. */
const LANDER_MIDDLE = 1.1;
/** Where the lander waits, in front of the open door. */
const WAITING = 24;
const APPROACH_FROM = 130;
/** Where the approach hands over to the last stretch, in front of the bay. */
const NEAR = 62;
const LEAVING_TO = 110;
const PLANET_BELOW = 190;
const PLANET_SPIN = 0.012;
/** The title's planet sits right of the middle, off the title, and the camera drifts past it. */
const TITLE_LOOK_X = -0.62;
const TITLE_LOOK_Y = 0.12;
const TITLE_DRIFT = 0.12;
/** Where the camera ends, above and beside the lander, looking down at it over the planet. */
const CHASE_OFFSET: readonly [number, number, number] = [8, 10, 9];

/**
 * Orbit above a world: the mothership, the lander and the bay's door between them. The lander lies
 * down as it does in orbit, with its top toward where it is going.
 */
export function createOrbitSet(level: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  addLights(scene);

  const planet = createPlanetModel(level, planetDetail);
  planet.group.position.set(0, -level.radius - PLANET_BELOW, 0);
  scene.add(planet.group);

  const ship = createMothershipModel();
  scene.add(ship.group);
  const lander = createLanderModel();
  lander.group.visible = false;
  scene.add(lander.group);

  const { doorX, cradleX } = ship;

  const setDoor = (open: number) => {
    const k = smoothstep(open, 0, 1);
    for (const leaf of ship.doors) leaf.mesh.position.x = leaf.closedX + leaf.slide * k;
  };
  const setSignal = (greens: number) => {
    ship.signalLights.forEach(({ material }, i) => {
      const green = i < greens;
      material.emissive.setHex(green ? SIGNAL_GREEN : SIGNAL_RED);
      material.emissiveIntensity = green ? SIGNAL_GREEN_LEVEL : SIGNAL_RED_LEVEL;
    });
  };
  /** Puts the lander's middle at x. It looks toward -X when leaving and +X when arriving. */
  const placeLander = (x: number, leaving: boolean, thrust: number) => {
    const towardDoor = leaving ? -1 : 1;
    lander.group.visible = true;
    lander.group.rotation.z = (-towardDoor * Math.PI) / 2;
    lander.group.position.set(x - towardDoor * LANDER_MIDDLE, 0, 0);
    lander.flame.visible = thrust > 0;
    lander.flame.scale.y = 0.5 + thrust * 1.6;
    lander.light.intensity = thrust * 4;
  };

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ shot, progress, seconds, camera }) {
      planet.group.rotateY(seconds * PLANET_SPIN);
      ship.update(seconds);

      switch (shot) {
        case 'intro-title': {
          ship.group.visible = false;
          lander.group.visible = false;
          const center = planet.group.position;
          const { radius } = level;
          const drift = TITLE_DRIFT * radius * progress;
          aim(
            camera,
            [center.x + radius * 0.5 + drift, center.y + radius * 0.5 - drift * 0.5, radius * 2.8],
            [center.x + radius * TITLE_LOOK_X, center.y + radius * TITLE_LOOK_Y, 0],
          );
          return;
        }
        case 'intro-arrival': {
          ship.group.visible = true;
          const exit = landerExit(progress);
          setSignal(signalGreens(exit.signal));
          setDoor(exit.door);
          const x = cradleX + (doorX - LEAVING_TO - cradleX) * exit.out;
          placeLander(x, true, exit.out > 0 ? 0.25 + exit.out * 0.5 : 0);
          // The camera stays by the ship until the lander is out, and then leaves to follow it.
          const shipView = between(
            [doorX - 46, 13, 46],
            [doorX - 92, 22, 26],
            smoothstep(progress, 0, 0.6),
          );
          const chaseView: [number, number, number] = [
            x + CHASE_OFFSET[0],
            CHASE_OFFSET[1],
            CHASE_OFFSET[2],
          ];
          aim(
            camera,
            between(shipView, chaseView, exit.follow),
            between([doorX + 4, 1, 0], [x, 0, 0], smoothstep(progress, 0.3, 0.7)),
          );
          return;
        }
        case 'outro-approach': {
          ship.group.visible = true;
          setSignal(signalGreens(smoothstep(progress, 0.25, 0.85)));
          setDoor(0);
          const arrived = smoothstep(progress, 0, 1);
          const x = doorX - APPROACH_FROM + (APPROACH_FROM - NEAR) * arrived;
          placeLander(x, false, (1 - arrived) * 0.5 + 0.2);
          aim(camera, between([x - 26, 4, 10], [x - 20, 3, 8], arrived), [doorX, -2, 0]);
          return;
        }
        case 'outro-near': {
          // From behind the lander and to one side, as the door opens ahead of it.
          ship.group.visible = true;
          setSignal(3);
          setDoor(smoothstep(progress, 0.15, 0.7));
          const arrived = smoothstep(progress, 0, 0.9);
          const x = doorX - NEAR + (NEAR - WAITING) * arrived;
          placeLander(x, false, (1 - arrived) * 0.3 + 0.08);
          aim(
            camera,
            between([doorX - 110, 14, 44], [doorX - 84, 10, 36], smoothstep(progress, 0, 1)),
            [doorX - 8, 0, 0],
          );
          return;
        }
        case 'outro-wait': {
          // The ship alone, its bay closed, until the signal breaks the calm.
          ship.group.visible = true;
          lander.group.visible = false;
          setSignal(0);
          setDoor(0);
          aim(
            camera,
            between([doorX - 74, 20, 58], [doorX - 66, 17, 52], smoothstep(progress, 0, 1)),
            [doorX + 2, 0, 0],
          );
          return;
        }
        case 'outro-dock': {
          ship.group.visible = true;
          setSignal(3);
          setDoor(1 - smoothstep(progress, 0.62, 0.92));
          const inside = smoothstep(progress, 0.05, 0.62);
          const x = doorX - WAITING + (cradleX - doorX + WAITING) * inside;
          placeLander(x, false, 0.15 * (1 - inside));
          aim(
            camera,
            between([doorX - 58, 15, 42], [doorX - 74, 20, 58], smoothstep(progress, 0, 1)),
            [doorX + 2, 0, 0],
          );
          return;
        }
        default:
      }
    },
  };
}
