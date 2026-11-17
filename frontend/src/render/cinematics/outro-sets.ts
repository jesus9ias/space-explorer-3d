import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { smoothstep } from '../calc/camera';
import { easeBetween, homeWormhole, wormholeEntry } from '../calc/cinematic';
import { createMothershipModel } from '../models/mothership';
import { createAsteroidGeometries, createPirateModel } from '../models/obstacles';
import { createPlanetModel } from '../models/planet';
import { createWormholeModel } from '../models/wormhole';
import { addLights, addStars, aim, between, type CinematicSet } from './set';

const HOLE_DISTANCE = 2400;
const HOLE_RADIUS = 620;
/** The ship's heading before it turns toward the wormhole. */
const SIDEWAYS = 1.35;
const WAY_UP = 40;
/** The wormhole's light on the hull, once it is open. */
const HOLE_LIGHT_COLOR = 0x9b7bff;
const HOLE_LIGHT_LEVEL = 3;
/** The light of the wormhole home, once its violet has turned warm (spec 8.2). */
const HOLE_LIGHT_WARM = new THREE.Color(0xffe0b0);

/** The wormhole by the ship, for its opening, the pass along the ship, the turn and the entry. */
export function createWormholeSet(world: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  addStars(scene);
  addLights(scene);

  const planet = createPlanetModel(world, planetDetail);
  planet.group.position.set(800, -world.radius - 520, -600);
  scene.add(planet.group);

  const hole = createWormholeModel();
  const mouth = new THREE.Group();
  mouth.position.set(0, WAY_UP, HOLE_DISTANCE);
  mouth.scale.setScalar(HOLE_RADIUS);
  mouth.add(hole.group);
  scene.add(mouth);

  // The violet light of the open mouth, which falls on the ship from where the mouth is.
  const holeLight = new THREE.DirectionalLight(HOLE_LIGHT_COLOR, 0);
  holeLight.position.copy(mouth.position);
  scene.add(holeLight, holeLight.target);

  const ship = createMothershipModel();
  scene.add(ship.group);

  const setOpen = (open: number) => {
    hole.setOpen(open);
    holeLight.intensity = open * HOLE_LIGHT_LEVEL;
  };

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ shot, progress, seconds, camera }) {
      hole.update(seconds);
      ship.update(seconds);
      switch (shot) {
        case 'outro-wormhole': {
          setOpen(smoothstep(progress, 0.05, 0.75));
          ship.group.position.set(0, 0, 0);
          ship.group.scale.setScalar(1);
          ship.group.rotation.y = SIDEWAYS;
          aim(camera, between([-210, 40, -230], [-260, 70, -300], smoothstep(progress, 0, 1)), [
            0,
            WAY_UP,
            900,
          ]);
          return 0;
        }
        case 'outro-ready': {
          // Close along the ship, from its tail to its nose at the height of its windows, with the
          // open wormhole waiting ahead.
          setOpen(1);
          ship.group.position.set(0, 0, 0);
          ship.group.scale.setScalar(1);
          ship.group.rotation.y = SIDEWAYS;
          aim(
            camera,
            between([-150, 32, -115], [120, 26, -95], smoothstep(progress, 0, 1)),
            between([0, 12, 0], [0, WAY_UP, 900], smoothstep(progress, 0.3, 1)),
          );
          return 0;
        }
        case 'outro-turn': {
          setOpen(1);
          ship.group.position.set(0, 0, 0);
          ship.group.scale.setScalar(1);
          ship.group.rotation.y = easeBetween(SIDEWAYS, 0, progress);
          aim(camera, between([-210, 70, -300], [-40, 60, -340], smoothstep(progress, 0, 1)), [
            0,
            WAY_UP,
            500,
          ]);
          return 0;
        }
        case 'outro-entry': {
          const entry = wormholeEntry(progress);
          setOpen(entry.holeOpen);
          ship.group.rotation.y = 0;
          ship.group.visible = entry.scale > 0;
          ship.group.position.set(0, WAY_UP * entry.travel, HOLE_DISTANCE * entry.travel);
          ship.group.scale.set(entry.scale, entry.scale, entry.scale * entry.stretch);
          aim(camera, between([-40, 60, -340], [0, 60, -130], smoothstep(progress, 0, 0.72)), [
            0,
            WAY_UP,
            HOLE_DISTANCE,
          ]);
          return entry.flash;
        }
        case 'final-wormhole-home': {
          // It opens, its violet turns to a warm white, and it takes the ship home.
          const home = homeWormhole(progress);
          const entry = wormholeEntry(home.entry);
          setOpen(home.entry > 0 ? entry.holeOpen : home.open);
          hole.setWarmth(home.warmth);
          holeLight.color.setHex(HOLE_LIGHT_COLOR).lerp(HOLE_LIGHT_WARM, home.warmth);
          ship.group.rotation.y = 0;
          ship.group.visible = entry.scale > 0;
          ship.group.position.set(0, WAY_UP * entry.travel, HOLE_DISTANCE * entry.travel);
          ship.group.scale.set(entry.scale, entry.scale, entry.scale * entry.stretch);
          aim(camera, between([-260, 90, -380], [-60, 60, -200], smoothstep(progress, 0, 0.8)), [
            0,
            WAY_UP,
            HOLE_DISTANCE * 0.6,
          ]);
          return home.entry > 0 ? entry.flash : 0;
        }
        default:
          return 0;
      }
    },
  };
}

const ROCK_COUNT = 26;
const ROCK_SHAPES = 6;
const ROCK_DRIFT = 3;
const BEYOND_PLANET_SPIN = 0.02;
/** A wing of pirates crosses the picture from left to right, close by the camera. */
const PIRATE_TRAVEL = 1000;
const PIRATE_START = -500;
const PIRATE_SCALE = 4.5;
const PIRATE_WING: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [-70, -20, -40],
  [-70, 25, 40],
];
const PIRATE_Y = 10;
const PIRATE_Z = -80;

/** The region beyond: the first world of the frontier, and the dangers that come with it. */
export function createBeyondSet(world: LevelConfig, planetDetail: number): CinematicSet {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03010a);
  addStars(scene);
  addLights(scene, 0xffd8f0, 2.8);

  const planet = createPlanetModel(world, planetDetail);
  planet.group.position.set(620, -420, -world.radius * 2.1);
  scene.add(planet.group);

  const geometries = createAsteroidGeometries(ROCK_SHAPES);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const rocks = Array.from({ length: ROCK_COUNT }, (_, i) => {
    const mesh = new THREE.Mesh(geometries[i % ROCK_SHAPES], material);
    mesh.position.set(
      (Math.random() - 0.5) * 340,
      (Math.random() - 0.5) * 170,
      -40 - Math.random() * 260,
    );
    mesh.scale.setScalar(5 + Math.random() * 14);
    scene.add(mesh);
    return {
      mesh,
      spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0),
    };
  });

  const pirates = PIRATE_WING.map((offset, i) => {
    const pirate = createPirateModel(i % 2);
    pirate.scale.setScalar(PIRATE_SCALE);
    pirate.rotation.y = Math.PI / 2;
    scene.add(pirate);
    return { pirate, offset };
  });

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ progress, seconds, camera }) {
      planet.group.rotateY(seconds * BEYOND_PLANET_SPIN);
      for (const { mesh, spin } of rocks) {
        mesh.rotation.x += spin.x * seconds;
        mesh.rotation.y += spin.y * seconds;
        mesh.position.z += ROCK_DRIFT * seconds;
      }
      const travelled = PIRATE_START + progress * PIRATE_TRAVEL;
      for (const { pirate, offset } of pirates) {
        pirate.position.set(travelled + offset[0], PIRATE_Y + offset[1], PIRATE_Z + offset[2]);
      }
      aim(camera, between([0, 18, 120], [24, 8, 92], smoothstep(progress, 0, 1)), [40, -6, -300]);
    },
  };
}
