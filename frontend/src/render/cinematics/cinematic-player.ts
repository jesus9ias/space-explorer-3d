import * as THREE from 'three';
import {
  BEYOND_LEVEL_ID,
  CINEMATIC_FADE_MS,
  EARTH_LOOK,
  FINAL_WORLD_LEVEL_ID,
  INTRO_MINERAL,
  MINERAL_WORLD_LEVEL_ID,
  SHOTS,
  TERMINUS_LEVEL_ID,
  VERDANIA_LEVEL_ID,
  type CinematicKind,
  type CinematicShot,
} from '../../content/cinematics';
import { levelById } from '../../content/levels';
import { shotBlackness, shotProgress } from '../calc/cinematic';
import { createCitySet } from './city-set';
import { createEarthSet } from './earth-set';
import { createGalaxySet, createRetreatSet, createRiseSet } from './final-sets';
import { createDepartureSet, createMineralSet, createSleepSet } from './intro-sets';
import { createOrbitSet } from './orbit-set';
import { createBeyondSet, createWormholeSet } from './outro-sets';
import { worldFrom, type CinematicSet } from './set';

const FIELD_OF_VIEW = 55;
/** A planet in a cinematic is one of many things to build, and is never seen from close by. */
const MAX_PLANET_DETAIL = 64;
const FLASH_LEVEL = 0.85;

export interface CinematicOptions {
  /** The limit of the graphics quality setting (spec 10.1). */
  maxPixelRatio: number;
  planetDetail: number;
  reducedFlash: boolean;
}

export interface CinematicPlayer {
  /** The canvas moves from one screen to the next, keeping its WebGL context. */
  canvas: HTMLCanvasElement;
  draw(shot: CinematicShot, elapsedMs: number, seconds: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

type Builder = readonly [readonly CinematicShot[], (detail: number) => CinematicSet];

const BUILDERS: Record<CinematicKind, readonly Builder[]> = {
  intro: [
    [
      ['intro-title', 'intro-arrival'],
      (detail) => createOrbitSet(levelById(VERDANIA_LEVEL_ID), detail),
    ],
    [['intro-city', 'intro-blackout'], () => createCitySet()],
    [['intro-departure'], (detail) => createDepartureSet(worldFrom(EARTH_LOOK), detail)],
    [['intro-sleep'], () => createSleepSet()],
    [
      ['intro-mineral'],
      (detail) => createMineralSet(INTRO_MINERAL, levelById(MINERAL_WORLD_LEVEL_ID), detail),
    ],
  ],
  outro: [
    [
      ['outro-approach', 'outro-near', 'outro-dock', 'outro-wait'],
      (detail) => createOrbitSet(levelById(TERMINUS_LEVEL_ID), detail),
    ],
    [['outro-earth'], (detail) => createEarthSet(worldFrom(EARTH_LOOK), detail)],
    [['outro-relight'], () => createCitySet()],
    [
      ['outro-wormhole', 'outro-ready', 'outro-turn', 'outro-entry'],
      (detail) => createWormholeSet(levelById(TERMINUS_LEVEL_ID), detail),
    ],
    [['outro-beyond'], (detail) => createBeyondSet(levelById(BEYOND_LEVEL_ID), detail)],
  ],
  final: [
    [['final-rise'], () => createRiseSet(levelById(FINAL_WORLD_LEVEL_ID))],
    [['final-retreat'], (detail) => createRetreatSet(levelById(FINAL_WORLD_LEVEL_ID), detail)],
    [['final-dock'], (detail) => createOrbitSet(levelById(FINAL_WORLD_LEVEL_ID), detail)],
    [
      ['final-wormhole-home'],
      (detail) => createWormholeSet(levelById(FINAL_WORLD_LEVEL_ID), detail),
    ],
    [['final-sleep'], () => createSleepSet()],
    [
      ['final-arrival'],
      (detail) => createDepartureSet(worldFrom(EARTH_LOOK), detail, { arriving: true }),
    ],
    [
      ['final-landing', 'final-welcome', 'final-festival', 'final-quiet'],
      () => createCitySet({ celebration: true }),
    ],
    [['final-sky'], () => createGalaxySet()],
  ],
};

/** Lets the page breathe between two sets, each of which takes a moment to build. */
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Builds the first set of a cinematic, the one of its first shot, and can draw as soon as it is
 * built. The other sets are built behind it, in the order they play, and a shot whose set is not
 * ready yet is black until it is (spec 8).
 */
export async function createCinematicPlayer(
  kind: CinematicKind,
  options: CinematicOptions,
): Promise<CinematicPlayer> {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, options.maxPixelRatio));
  renderer.autoClear = false;
  // The planet past the window of the sleep chamber is cut off at the window's edges.
  renderer.localClippingEnabled = true;

  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 30000);
  const detail = Math.min(options.planetDetail, MAX_PLANET_DETAIL);

  const sets = new Map<CinematicShot, CinematicSet>();
  let disposed = false;
  const build = ([shots, create]: Builder) => {
    const set = create(detail);
    renderer.compile(set.scene, camera);
    for (const shot of shots) sets.set(shot, set);
  };
  const disposeSets = () => {
    const scenes = new Set([...sets.values()].map((set) => set.scene));
    for (const scene of scenes) {
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material: THREE.Material) => material.dispose());
        }
      });
    }
    sets.clear();
  };

  const [first, ...rest] = BUILDERS[kind];
  await nextTask();
  build(first!);
  void (async () => {
    for (const builder of rest) {
      await nextTask();
      if (disposed) return;
      build(builder);
    }
  })();

  // The fades are one flat color drawn over the picture.
  const coverMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  });
  const cover = new THREE.Scene();
  cover.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), coverMaterial));
  const coverCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

  return {
    canvas,
    draw(shot, elapsedMs, seconds) {
      const set = sets.get(shot);
      if (!set) {
        renderer.clear();
        return;
      }
      const timing = SHOTS[shot];
      if (camera.near !== set.near || camera.far !== set.far) {
        camera.near = set.near;
        camera.far = set.far;
        camera.updateProjectionMatrix();
      }
      const flash =
        set.draw({
          shot,
          progress: shotProgress(elapsedMs, timing.durationMs),
          seconds,
          camera,
        }) ?? 0;

      renderer.clear();
      renderer.render(set.scene, camera);

      const blackness = shotBlackness(elapsedMs, timing, CINEMATIC_FADE_MS);
      const white = options.reducedFlash ? 0 : flash * FLASH_LEVEL;
      if (blackness > 0 || white > 0) {
        coverMaterial.color.setHex(white > blackness ? 0xffffff : 0x000000);
        coverMaterial.opacity = Math.max(blackness, white);
        renderer.clearDepth();
        renderer.render(cover, coverCamera);
      }
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    },
    dispose() {
      disposed = true;
      disposeSets();
      coverMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
