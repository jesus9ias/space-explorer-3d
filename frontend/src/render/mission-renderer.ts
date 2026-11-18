import * as THREE from 'three';
import type { LevelConfig } from '../content/types';
import type { GameEvent } from '../core/mission/events';
import type { MissionState } from '../core/mission/types';
import { interpolatePosition } from './calc/interpolate';
import type { Frame, View } from './frame';
import { createAmbienceView } from './views/ambience-view';
import { createCapView } from './views/cap-view';
import {
  createCameraView,
  createEffectsView,
  createLanderView,
  createSitesView,
} from './views/lander-views';
import { createCombatView, createFightersView, createWarlordView } from './views/combat-views';
import { createBlastLight } from './views/explosions';
import { createTerrainView } from './views/terrain-view';
import { createWeatherView } from './views/weather-views';
import {
  createLaunchBayView,
  createObstaclesView,
  createPlanetView,
  createSkyView,
} from './views/world-views';

// Frame rate follows the pixel count, so only the High setting goes above this (D-24, D-29).
const MAX_PIXEL_RATIO = 1;
const FAR_PLANE = 30000;
const FIELD_OF_VIEW = 60;
const MAX_LANDER_JUMP = 50;

export interface MissionRenderer {
  draw(state: MissionState, previous: MissionState, alpha: number, seconds: number): void;
  onEvents(events: readonly GameEvent[]): void;
  dispose(): void;
}

/** What the graphics quality setting scales (spec 10.1). */
export interface RenderQuality {
  pixelRatio?: number;
  planetDetail?: number;
  patchResolution?: number;
  particleDensity?: number;
  reducedFlash?: boolean;
}

export function createMissionRenderer(
  canvas: HTMLCanvasElement,
  level: LevelConfig,
  quality: RenderQuality = {},
): MissionRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    logarithmicDepthBuffer: true,
  });
  renderer.setPixelRatio(quality.pixelRatio ?? Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, FAR_PLANE);
  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / Math.max(1, clientHeight);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Render order: icosphere, cap, ocean, terrain, water, then overlays (spec 9.3).
  const terrain = createTerrainView(level, quality.patchResolution);
  scene.add(terrain.group);
  const planet = createPlanetView(level, scene, quality.planetDetail);
  const cap = createCapView(level, planet.group);
  // One light for the fight's explosions, only on a level that has one (D-69).
  const fight = (level.aliens?.length ?? 0) > 0 || level.boss !== undefined;
  const blast = fight ? createBlastLight(scene) : null;
  const views: View[] = [
    terrain,
    planet,
    cap,
    createObstaclesView(level, scene),
    createFightersView(level, scene),
    createLaunchBayView(scene),
    createLanderView(level, scene),
    createSitesView(level, scene),
    createCombatView(level, scene, quality.reducedFlash, blast),
    createWarlordView(level, scene, quality.reducedFlash, blast),
    ...(blast ? [blast] : []),
    createWeatherView(level, scene),
    createEffectsView(level, scene, quality.reducedFlash),
    createAmbienceView(level, scene, reducedMotion, quality.particleDensity),
    createCameraView(level, camera, reducedMotion || quality.reducedFlash === true),
    createSkyView(level, scene, camera),
  ];

  // Compiling here keeps the stall out of the mission (spec 10.1).
  renderer.compile(scene, camera);

  let lastFrame: Frame | null = null;
  let lastTime = 0;

  return {
    draw(state, previous, alpha, seconds) {
      if (state.time < lastTime) views.forEach((view) => view.reset?.());
      lastTime = state.time;

      const frame: Frame = {
        state,
        previous,
        alpha,
        seconds,
        lander: interpolatePosition(previous.lander, state.lander, alpha, MAX_LANDER_JUMP),
        onPlanet: state.orbit.distance >= state.orbit.goal,
        terrainFade: terrain.fade,
      };
      lastFrame = frame;
      for (const view of views) {
        view.update(frame);
        frame.terrainFade = terrain.fade;
      }
      renderer.render(scene, camera);
    },
    onEvents(events) {
      if (!lastFrame) return;
      for (const view of views) view.onEvents?.(events, lastFrame);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      terrain.dispose();
      cap.dispose();
      // Every level builds its own scene, so a finished one must give all of it back.
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material: THREE.Material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
