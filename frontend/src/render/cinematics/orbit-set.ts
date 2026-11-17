import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { CONSTANTS } from '../../core/constants';
import { smoothstep } from '../calc/camera';
import { landerExit, signalGreens } from '../calc/cinematic';
import { orbitLanderPose } from '../calc/launch-view';
import { createLanderModel } from '../models/lander';
import { CINEMATIC_SCALE, createMothershipModel } from '../models/mothership';
import { createPlanetModel } from '../models/planet';
import { addLights, addStars, aim, between, type CinematicSet } from './set';

const SIGNAL_RED = 0xff2a1a;
const SIGNAL_GREEN = 0x35ff6a;
const SIGNAL_RED_LEVEL = 1.2;
const SIGNAL_GREEN_LEVEL = 3;
const BAY_LAMP_COLOR = 0xbfe3ff;
const BAY_LAMP_LEVEL = 150;
const BAY_LAMP_REACH = 90;
const BAY_LAMP_Y = 8;

/** Where the lander waits, in front of the open door. */
const WAITING = 30;
/** Where the approach starts: so far that the ship is small. */
const APPROACH_FROM = 520;
/** Where the approach hands over to the last stretch, in front of the bay. */
const NEAR = 70;
const LEAVING_TO = 160;
const PLANET_BELOW = 190;
const PLANET_SPIN = 0.012;
/** The title's planet sits right of the middle, off the title, and the camera drifts past it. */
const TITLE_LOOK_X = -0.62;
const TITLE_LOOK_Y = 0.12;
const TITLE_DRIFT = 0.12;
/** Where the camera ends, above and beside the lander, looking down at it over the planet. */
const CHASE_OFFSET: readonly [number, number, number] = [16, 20, 18];
/** The camera on the approach, behind the lander and to one side, close to it. */
const APPROACH_CAMERA: readonly [number, number, number] = [-28, 8, 24];
const APPROACH_LOOK_AHEAD = 60;
/** When the lights of the frame come on, over the approach. */
const GUIDE_LIGHTS_FROM = 0.55;
const GUIDE_LIGHTS_TO = 0.9;
/**
 * Over the docking: the door opens, the lander goes in, the arms close, the gangway comes out and
 * the door closes.
 */
const DOCK_DOOR_OPEN_FROM = 0.03;
const DOCK_DOOR_OPEN_TO = 0.22;
const DOCK_INSIDE_FROM = 0.24;
const DOCK_INSIDE_TO = 0.64;
const DOCK_ARMS_TO = 0.74;
const DOCK_GANGWAY_TO = 0.86;
const DOCK_DOOR_FROM = 0.84;
const DOCK_DOOR_TO = 0.98;

/**
 * Orbit above a world: the mothership, the lander and the bay's door between them. The lander lies
 * down as it does in orbit, with its top toward where it is going, and both are drawn at the
 * cinematics' scale.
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
  const { doorX, cradleX, bay } = ship;

  // A lamp inside the bay, so that it shows lit through the open door from afar. The set is
  // built with it, so it recompiles nothing (spec 10.1).
  const bayLamp = new THREE.PointLight(BAY_LAMP_COLOR, BAY_LAMP_LEVEL, BAY_LAMP_REACH, 2);
  bayLamp.position.set(cradleX, BAY_LAMP_Y, 0);
  ship.group.add(bayLamp);

  // The lander flies along the bay's own frame, so that it lies as it does in a mission and its
  // center passes through the cradle at y = 0.
  const way = new THREE.Group();
  way.rotation.y = Math.PI / 2;
  way.position.copy(bay.group.position);
  way.scale.setScalar(CINEMATIC_SCALE);
  ship.group.add(way);
  const pose = new THREE.Group();
  way.add(pose);
  const lander = createLanderModel();
  const lying = orbitLanderPose(0, 0, 0, 0, 0, CONSTANTS.LANDER_CENTER_HEIGHT);
  lander.group.position.set(lying.x, lying.y, lying.z);
  lander.group.rotation.set(lying.pitch, 0, lying.roll, lying.order);
  pose.add(lander.group);
  pose.visible = false;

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
  /** Puts the lander's center at x. Its top looks toward -X when leaving and +X when arriving. */
  const placeLander = (x: number, leaving: boolean, thrust: number) => {
    pose.visible = true;
    pose.position.z = (x - cradleX) / CINEMATIC_SCALE;
    pose.rotation.y = leaving ? 0 : Math.PI;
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
          pose.visible = false;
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
          // The guide lights and the signal, then the door opens and the arms let go.
          ship.group.visible = true;
          const exit = landerExit(progress);
          ship.setGuideLights(exit.signal);
          setSignal(signalGreens(exit.signal));
          setDoor(exit.door);
          bay.setGangway(0);
          bay.setRelease(exit.door);
          const x = cradleX + (doorX - LEAVING_TO - cradleX) * exit.out;
          placeLander(x, true, exit.out > 0 ? 0.25 + exit.out * 0.5 : 0);
          // The camera stays by the ship until the lander is out, and then leaves to follow it.
          const shipView = between(
            [doorX - 60, 16, 60],
            [doorX - 110, 26, 36],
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
          // From far away, close behind the lander, as the ship grows and lights its frame.
          ship.group.visible = true;
          ship.setGuideLights(smoothstep(progress, GUIDE_LIGHTS_FROM, GUIDE_LIGHTS_TO));
          setSignal(3);
          setDoor(0);
          bay.setGangway(0);
          bay.setRelease(1);
          const arrived = smoothstep(progress, 0, 1);
          const x = doorX - APPROACH_FROM + (APPROACH_FROM - NEAR) * arrived;
          placeLander(x, false, (1 - arrived) * 0.5 + 0.2);
          aim(
            camera,
            [x + APPROACH_CAMERA[0], APPROACH_CAMERA[1], APPROACH_CAMERA[2]],
            between([x + APPROACH_LOOK_AHEAD, 0, 0], [x + APPROACH_LOOK_AHEAD / 2, -1, 0], arrived),
          );
          return;
        }
        case 'outro-near': {
          // From behind the lander and to one side, as the door opens ahead of it on the lit bay.
          ship.group.visible = true;
          ship.setGuideLights(1);
          setSignal(3);
          setDoor(smoothstep(progress, 0.15, 0.7));
          bay.setGangway(0);
          bay.setRelease(1);
          const arrived = smoothstep(progress, 0, 0.9);
          const x = doorX - NEAR + (NEAR - WAITING) * arrived;
          placeLander(x, false, (1 - arrived) * 0.3 + 0.08);
          aim(
            camera,
            between([doorX - 124, 18, 46], [doorX - 92, 12, 30], smoothstep(progress, 0, 1)),
            [doorX - 8, 0, 0],
          );
          return;
        }
        case 'outro-wait': {
          // The ship alone, its bay closed and dark, until the signal breaks the calm.
          ship.group.visible = true;
          pose.visible = false;
          ship.setGuideLights(0);
          setSignal(0);
          setDoor(0);
          aim(
            camera,
            between([doorX - 74, 20, 58], [doorX - 66, 17, 52], smoothstep(progress, 0, 1)),
            [doorX + 2, 0, 0],
          );
          return;
        }
        case 'outro-dock':
        case 'final-dock': {
          // In through the door, the arms close, the gangway reaches the hatch, the door closes.
          ship.group.visible = true;
          ship.setGuideLights(1);
          setSignal(3);
          const inside = smoothstep(progress, DOCK_INSIDE_FROM, DOCK_INSIDE_TO);
          const x = doorX - WAITING + (cradleX - doorX + WAITING) * inside;
          placeLander(x, false, inside > 0 && inside < 1 ? 0.15 : 0.05);
          bay.setRelease(1 - smoothstep(progress, DOCK_INSIDE_TO, DOCK_ARMS_TO));
          bay.setGangway(smoothstep(progress, DOCK_ARMS_TO, DOCK_GANGWAY_TO));
          setDoor(
            smoothstep(progress, DOCK_DOOR_OPEN_FROM, DOCK_DOOR_OPEN_TO) -
              smoothstep(progress, DOCK_DOOR_FROM, DOCK_DOOR_TO),
          );
          // From in front of the bay, so that the door and the depth behind it can be seen.
          aim(
            camera,
            between([doorX - 84, 14, 34], [doorX - 46, 7, 16], smoothstep(progress, 0, 1)),
            [doorX + 6, -1, 0],
          );
          return;
        }
        default:
      }
    },
  };
}
