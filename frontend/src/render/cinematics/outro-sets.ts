import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { smoothstep } from '../calc/camera';
import { easeBetween, wormholeEntry } from '../calc/cinematic';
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

  const ship = createMothershipModel();
  scene.add(ship.group);

  return {
    scene,
    near: 1,
    far: 30000,
    draw({ shot, progress, seconds, camera }) {
      hole.update(seconds);
      ship.update(seconds);
      switch (shot) {
        case 'outro-wormhole': {
          hole.setOpen(smoothstep(progress, 0.05, 0.75));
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
          // Along the ship, from its tail to its nose, with the open wormhole waiting ahead.
          hole.setOpen(1);
          ship.group.position.set(0, 0, 0);
          ship.group.scale.setScalar(1);
          ship.group.rotation.y = SIDEWAYS;
          aim(
            camera,
            between([-230, 130, -170], [190, 110, -150], smoothstep(progress, 0, 1)),
            between([0, 0, 0], [0, WAY_UP, 900], smoothstep(progress, 0.3, 1)),
          );
          return 0;
        }
        case 'outro-turn': {
          hole.setOpen(1);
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
          hole.setOpen(entry.holeOpen);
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
const PIRATE_TRAVEL = 1200;
const PIRATE_START = -600;

/** The region beyond: a world no one has seen, and the dangers that come with it. */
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

  const pirates = [0, 1].map((kind) => {
    const pirate = createPirateModel(kind);
    pirate.scale.setScalar(3);
    scene.add(pirate);
    return pirate;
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
      const travelled = progress * PIRATE_TRAVEL;
      pirates.forEach((pirate, i) => {
        const side = i === 0 ? 1 : -1;
        pirate.position.set(side * (PIRATE_START + travelled), 24 - i * 46, -90 - i * 60);
        pirate.rotation.y = (side * Math.PI) / 2;
      });
      aim(camera, between([0, 18, 120], [24, 8, 92], smoothstep(progress, 0, 1)), [40, -6, -300]);
    },
  };
}
