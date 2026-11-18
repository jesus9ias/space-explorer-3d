import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  arrivedWarlord,
  relicMission,
  WARLORD_LEVEL_ID,
} from '../../../../features/support/boss-builder';
import { ground, withState } from '../../../../features/support/mission-builder';
import type { GameEvent } from '../../../core/mission/events';
import type { AlienState, MissionState, Point } from '../../../core/mission/types';
import type { Frame, View } from '../../frame';
import { createCombatView, createWarlordView } from '../combat-views';
import { createCameraView } from '../lander-views';

const FRAME_SECONDS = 1 / 30;
/** Close enough to an alien's center to be one of its parts. */
const PART_REACH = 3;

function frameOf(state: MissionState, seconds = FRAME_SECONDS): Frame {
  const { x, y, z } = state.lander;
  return {
    state,
    previous: state,
    alpha: 1,
    seconds,
    lander: { x, y, z },
    onPlanet: true,
    terrainFade: 1,
  };
}

function play(view: View, state: MissionState, seconds: number): void {
  for (let t = 0; t < seconds; t += FRAME_SECONDS) view.update(frameOf(state));
}

const worldOf = (object: THREE.Object3D) => object.getWorldPosition(new THREE.Vector3());

function shownMeshes(scene: THREE.Scene): THREE.Mesh[] {
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  scene.traverseVisible((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

const near = (scene: THREE.Scene, at: Point, reach: number) =>
  shownMeshes(scene).filter(
    (mesh) => worldOf(mesh).distanceTo(new THREE.Vector3(at.x, at.y, at.z)) < reach,
  );

const blendingOf = (mesh: THREE.Mesh) => (mesh.material as THREE.Material).blending;
const isFire = (mesh: THREE.Mesh) =>
  (mesh.material as THREE.Material).transparent && mesh.material instanceof THREE.MeshBasicMaterial;

/** A ground alien of level 13 (a sentinel or a carrier), alive. */
function groundAlienMission() {
  const state = relicMission(13);
  const alien = state.aliens.find((each) => each.kind === 'carrier' || each.kind === 'sentinel');
  if (!alien) throw new Error('level 13 has no ground alien');
  return { state, alien };
}

function killed(state: MissionState, alien: AlienState): MissionState {
  return withState(state, {
    aliens: state.aliens.map((each) =>
      each.id === alien.id ? { ...each, hp: 0, alive: false } : each,
    ),
  });
}

const destroyed = (alien: AlienState): GameEvent => ({
  type: 'AlienDestroyed',
  id: alien.id,
  kind: alien.kind,
  drop: alien.drop,
});

function alienScene(reducedFlash = false) {
  const { state, alien } = groundAlienMission();
  const scene = new THREE.Scene();
  const view = createCombatView(state.params.level, scene, reducedFlash);
  play(view, state, FRAME_SECONDS);
  const parts = near(scene, alien, PART_REACH);
  const home = parts.map(worldOf);
  const dead = killed(state, alien);
  view.onEvents?.([destroyed(alien)], frameOf(dead));
  return { state, alien, scene, view, parts, home, dead };
}

describe('T-RENDER: a destroyed alien explodes (spec 18.11, D-69)', () => {
  it('shows a fireball of additive puffs at its center', () => {
    const { alien, scene, view, dead } = alienScene();
    play(view, dead, 0.2);
    const fire = near(scene, alien, PART_REACH).filter(isFire);
    expect(fire.length).toBeGreaterThan(0);
    expect(new Set(fire.map(blendingOf))).toEqual(new Set([THREE.AdditiveBlending]));
  });

  it('draws its fireball without additive light under reduced flash', () => {
    const { alien, scene, view, dead } = alienScene(true);
    play(view, dead, 0.2);
    const fire = near(scene, alien, PART_REACH).filter(isFire);
    expect(fire.length).toBeGreaterThan(0);
    expect(new Set(fire.map(blendingOf))).toEqual(new Set([THREE.NormalBlending]));
  });

  it('throws its parts outward instead of shrinking them away', () => {
    const { alien, parts, home, view, dead } = alienScene();
    expect(parts.length).toBeGreaterThan(2);
    play(view, dead, 0.3);
    const center = new THREE.Vector3(alien.x, alien.y, alien.z);
    const moved = parts.filter(
      (part, i) => worldOf(part).distanceTo(center) > home[i]!.distanceTo(center) + 0.5,
    );
    expect(moved.length).toBeGreaterThan(parts.length / 2);
  });

  it('rests its parts on the ground, still shown, and the fire is gone', () => {
    const { alien, state, scene, parts, view, dead } = alienScene();
    play(view, dead, 6);
    const shown = new Set(shownMeshes(scene));
    for (const part of parts) {
      expect(shown.has(part)).toBe(true);
      const at = worldOf(part);
      expect(at.y).toBeGreaterThan(ground(state, at.x, at.z) - 0.5);
    }
    const before = parts.map(worldOf);
    play(view, dead, 1);
    parts.forEach((part, i) => expect(worldOf(part).distanceTo(before[i]!)).toBeLessThan(1e-6));
    expect(near(scene, alien, 20).filter(isFire)).toHaveLength(0);
  });

  it('puts the alien back together when a run starts again', () => {
    const { state, scene, parts, home, view, dead } = alienScene();
    play(view, dead, 1);
    view.reset?.();
    play(view, state, FRAME_SECONDS);
    const shown = new Set(shownMeshes(scene));
    parts.forEach((part, i) => {
      expect(shown.has(part)).toBe(true);
      expect(worldOf(part).distanceTo(home[i]!)).toBeLessThan(1e-6);
    });
  });
});

function warlordMission(alive: boolean): MissionState {
  const base = relicMission(WARLORD_LEVEL_ID);
  const x = base.lander.x + 30;
  const z = base.lander.z;
  const y = ground(base, x, z) + base.bossConstants.BOSS_ALTITUDE;
  return withState(base, {
    aliens: [],
    phase: 'ESCAPE',
    warlord: { ...arrivedWarlord(x, y, z), hp: alive ? 40 : 0, alive },
  });
}

describe('T-RENDER: the Warlord explodes (spec 18.11, D-69)', () => {
  it('throws its parts to the ground under a fireball', () => {
    const alive = warlordMission(true);
    const dead = warlordMission(false);
    const warlord = alive.warlord!;
    const radius = alive.bossConstants.BOSS_RADIUS;
    const scene = new THREE.Scene();
    const view = createWarlordView(alive.params.level, scene);
    play(view, alive, FRAME_SECONDS);
    const parts = near(scene, warlord, radius * 1.5).filter((mesh) => !isFire(mesh));
    expect(parts.length).toBeGreaterThan(2);

    view.onEvents?.([{ type: 'BossDefeated' }], frameOf(dead));
    play(view, dead, 0.3);
    expect(near(scene, warlord, radius * 2).filter(isFire).length).toBeGreaterThan(0);

    play(view, dead, 10);
    const shown = new Set(shownMeshes(scene));
    for (const part of parts) {
      if (!part.visible || (part.material as THREE.Material).transparent) continue;
      expect(shown.has(part)).toBe(true);
      const at = worldOf(part);
      expect(at.y - ground(dead, at.x, at.z)).toBeLessThan(radius);
    }
  });
});

describe('T-RENDER: only the Warlord shakes the camera (spec 18.11, D-69)', () => {
  function cameraAfter(events: GameEvent[], reducedMotion = false) {
    const state = warlordMission(false);
    const camera = new THREE.PerspectiveCamera();
    const view = createCameraView(state.params.level, camera, reducedMotion);
    play(view, state, 0.5);
    view.onEvents?.(events, frameOf(state));
    play(view, state, 0.2);
    return camera.position.clone();
  }

  it('shakes on the Warlord defeat', () => {
    expect(cameraAfter([{ type: 'BossDefeated' }]).distanceTo(cameraAfter([]))).toBeGreaterThan(
      0.01,
    );
  });

  it('does not shake for an alien, or under reduced motion', () => {
    const alien: GameEvent = { type: 'AlienDestroyed', id: 'a', kind: 'drone', drop: null };
    expect(cameraAfter([alien]).distanceTo(cameraAfter([]))).toBeLessThan(1e-9);
    expect(
      cameraAfter([{ type: 'BossDefeated' }], true).distanceTo(cameraAfter([], true)),
    ).toBeLessThan(1e-9);
  });
});
