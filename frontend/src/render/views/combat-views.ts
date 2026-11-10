import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import type { AlienState, Point } from '../../core/mission/types';
import type { Frame, View } from '../frame';
import {
  createAlienModel,
  createBoltModel,
  createFighterModel,
  createRelicModel,
  type AlienModel,
} from '../models/xaugork';
import { interpolatePosition } from '../calc/interpolate';

const SHOT_COLOR = 0x9dff4a;
const FIRE_COLOR = 0xff3322;
const SHOT_SECONDS = 0.18;
const WRECK_SECONDS = 0.7;
const GLOW_IDLE = 0.6;
const GLOW_CHARGED = 3.5;
const DRONE_TURN = 0.6;
const RELIC_SPIN = 1.5;

const UP = new THREE.Vector3(0, 1, 0);

/** A thin beam between two points. One mesh per beam, reused every frame. */
function createBeam(color: number, radius: number): THREE.Mesh {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 1, 6),
    new THREE.MeshBasicMaterial({ color }),
  );
  beam.visible = false;
  return beam;
}

function stretch(beam: THREE.Mesh, from: Point, to: Point): void {
  const a = new THREE.Vector3(from.x, from.y, from.z);
  const b = new THREE.Vector3(to.x, to.y, to.z);
  beam.position.copy(a).add(b).multiplyScalar(0.5);
  beam.scale.y = Math.max(0.01, a.distanceTo(b));
  beam.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
}

interface AlienSlot {
  id: string;
  model: AlienModel;
  shot: THREE.Mesh;
  shotTime: number;
  shotTo: Point | null;
  wreckTime: number;
}

/**
 * The Xaugork on the planet, their shots, the lander's fire and the relics they drop (spec 18.11).
 * It only draws what the simulation says: no rule lives here (spec 3.5).
 */
export function createCombatView(level: LevelConfig, scene: THREE.Scene): View {
  const sites = level.aliens ?? [];
  const slots: AlienSlot[] = sites.map((site) => {
    const model = createAlienModel(site.kind);
    model.group.visible = false;
    const shot = createBeam(SHOT_COLOR, 0.08);
    scene.add(model.group, shot);
    return { id: site.id, model, shot, shotTime: 0, shotTo: null, wreckTime: 0 };
  });
  const fire = createBeam(FIRE_COLOR, 0.1);
  scene.add(fire);
  const relics = sites
    .filter((site) => site.drop && 'relic' in site.drop)
    .map(() => {
      const model = createRelicModel();
      model.visible = false;
      scene.add(model);
      return model;
    });

  const alienOf = (frame: Frame, id: string): AlienState | undefined =>
    frame.state.aliens.find((alien) => alien.id === id);

  return {
    update(frame) {
      const { state, seconds, terrainFade } = frame;
      const shown = frame.onPlanet && terrainFade > 0;
      for (const slot of slots) {
        const alien = alienOf(frame, slot.id);
        const { group, glow } = slot.model;
        slot.wreckTime = Math.max(0, slot.wreckTime - seconds);
        const standing = alien !== undefined && (alien.alive || slot.wreckTime > 0);
        group.visible = shown && standing;
        if (alien && group.visible) {
          group.position.set(alien.x, alien.y, alien.z);
          if (alien.kind === 'drone') group.rotation.y -= DRONE_TURN * seconds;
          else group.lookAt(frame.lander.x, alien.y, frame.lander.z);
          // A wreck sinks and shrinks as it falls apart.
          const wreck = alien.alive ? 1 : slot.wreckTime / WRECK_SECONDS;
          group.scale.setScalar(Math.max(0.05, wreck));
          const charge = state.combat.ALIEN_KINDS[alien.kind].charge;
          const charged = alien.charge > 0 ? 1 - alien.charge / charge : 0;
          glow.emissiveIntensity = GLOW_IDLE + (GLOW_CHARGED - GLOW_IDLE) * charged;
        }
        slot.shotTime = Math.max(0, slot.shotTime - seconds);
        slot.shot.visible =
          shown && slot.shotTime > 0 && alien !== undefined && slot.shotTo !== null;
        if (slot.shot.visible && alien && slot.shotTo) stretch(slot.shot, alien, slot.shotTo);
      }

      const target = state.aliens.find((alien) => alien.id === state.target);
      fire.visible = shown && state.firing && target !== undefined;
      if (fire.visible && target) {
        const from = {
          x: frame.lander.x,
          y: frame.lander.y + state.constants.LANDER_CENTER_HEIGHT,
          z: frame.lander.z,
        };
        stretch(fire, from, target);
      }

      relics.forEach((model, i) => {
        const relic = state.relics[i];
        model.visible = shown && relic !== undefined && relic.dropped && !relic.collected;
        if (relic && model.visible) {
          model.position.set(relic.x, relic.y, relic.z);
          model.rotation.y += RELIC_SPIN * seconds;
        }
      });
    },
    onEvents(events) {
      for (const event of events) {
        if (event.type !== 'AlienFired' && event.type !== 'AlienDestroyed') continue;
        const slot = slots.find((candidate) => candidate.id === event.id);
        if (!slot) continue;
        if (event.type === 'AlienDestroyed') {
          slot.wreckTime = WRECK_SECONDS;
          continue;
        }
        // The shot goes where the charge aimed: past the lander, if it moved away.
        slot.shotTo = event.at ?? null;
        slot.shotTime = SHOT_SECONDS;
      }
    },
    reset() {
      for (const slot of slots) {
        slot.shotTime = 0;
        slot.wreckTime = 0;
      }
    },
  };
}

/** Room for the bolts in flight: each fighter has at most a couple at once. */
const BOLTS_PER_FIGHTER = 2;
/** Drawn larger than life, so that a fighter 90 u ahead reads at a glance. */
const FIGHTER_SCALE = 2.6;
/** A move longer than this in one step is a respawn, not a flight. */
const MAX_STEP_JUMP = 20;

/** The Xaugork fighters in orbit and their bolts (spec 18.11). It only draws. */
export function createFightersView(level: LevelConfig, scene: THREE.Scene): View {
  const count = level.orbit.fighters ?? 0;
  const fighters = Array.from({ length: count }, () => {
    const model = createFighterModel();
    model.group.scale.setScalar(FIGHTER_SCALE);
    model.group.visible = false;
    scene.add(model.group);
    return model;
  });
  const bolts = Array.from({ length: count * BOLTS_PER_FIGHTER }, () => {
    const mesh = createBoltModel();
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const direction = new THREE.Vector3();

  return {
    update({ state, previous, alpha, onPlanet }) {
      const showing = !onPlanet && state.phase === 'ORBIT';
      fighters.forEach(({ group, glow }, i) => {
        const now = state.orbit.fighters[i];
        group.visible = showing && now?.active === true;
        if (!now?.active || !group.visible) return;
        const before = previous.orbit.fighters[i] ?? now;
        const at = interpolatePosition(before.active ? before : now, now, alpha, MAX_STEP_JUMP);
        group.position.set(at.x, at.y, at.z);
        const charged = now.charge > 0 ? 1 - now.charge / state.combat.FIGHTER_CHARGE : 0;
        glow.emissiveIntensity = GLOW_IDLE + (GLOW_CHARGED - GLOW_IDLE) * charged;
      });
      bolts.forEach((mesh, i) => {
        const bolt = state.orbit.bolts[i];
        mesh.visible = showing && bolt !== undefined;
        if (!bolt || !mesh.visible) return;
        mesh.position.set(bolt.x, bolt.y, bolt.z);
        mesh.quaternion.setFromUnitVectors(
          UP,
          direction.set(bolt.vx, bolt.vy, bolt.vz).normalize(),
        );
      });
    },
  };
}
