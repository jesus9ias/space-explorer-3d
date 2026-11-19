import * as THREE from 'three';
import type { AlienKind, LevelConfig } from '../../content/types';
import type { AlienState, Point } from '../../core/mission/types';
import type { Frame, View } from '../frame';
import { ORBIT_VARIETY } from '../../core/constants';
import { WARLORD_TARGET } from '../../core/combat/warlord';
import {
  createAlienModel,
  createBoltModel,
  createFighterModel,
  createKeyModel,
  createRelicModel,
  createWarlordModel,
  type AlienModel,
  type WarlordModel,
} from '../models/xaugork';
import { interpolatePosition } from '../calc/interpolate';
import { createFireball, type Fireball } from '../models/markers';
import { createWreck, type BlastLight, type Wreck } from './explosions';

const SHOT_COLOR = 0x9dff4a;
const FIRE_COLOR = 0xff3322;
const SHOT_SECONDS = 0.18;
const GLOW_IDLE = 0.6;
const GLOW_CHARGED = 3.5;
const DRONE_TURN = 0.6;
const RELIC_SPIN = 1.5;
/** Beams for one volley: BOSS_VOLLEY points. */
const VOLLEY_BEAMS = 3;
/** Room for the drones the Warlord releases: twice its BOSS_DRONES. */
const SPARE_DRONES = 4;

const UP = new THREE.Vector3(0, 1, 0);

/** An alien's explosion (D-69): smaller and shorter than the lander's. */
const BLAST_SECONDS = 1.2;
const BLAST_SCALE: Record<AlienKind, number> = {
  sentinel: 0.8,
  carrier: 1.1,
  drone: 0.6,
  interceptor: 0.7,
};
const DEBRIS_SPEED = 7;
/** Long enough for a drone's parts to land, not for a high interceptor's. */
const DEBRIS_AIR_SECONDS = 5;
const BLAST_LIGHT = 120;
const BLAST_RANGE = 35;
const BLAST_LIGHT_SECONDS = 0.5;
/** Room for the explosions at once: the Warlord's drones may fall together. */
const FIREBALLS = 4;

interface Blast {
  fireball: Fireball;
  /** Seconds since it started, or -1 when idle. */
  time: number;
}

function createBlasts(scene: THREE.Scene, count: number, reducedFlash: boolean): Blast[] {
  return Array.from({ length: count }, () => {
    const fireball = createFireball(reducedFlash);
    scene.add(fireball.group);
    return { fireball, time: -1 };
  });
}

function updateBlast(blast: Blast, seconds: number, duration: number): void {
  if (blast.time < 0) return;
  blast.time += seconds;
  const progress = blast.time / duration;
  blast.fireball.update(seconds, progress);
  if (progress >= 1) {
    blast.fireball.hide();
    blast.time = -1;
  }
}

function resetBlast(blast: Blast): void {
  blast.fireball.hide();
  blast.time = -1;
}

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
  wreck: Wreck;
}

/**
 * The Xaugork on the planet, their shots, the lander's fire and the relics they drop (spec 18.11).
 * It only draws what the simulation says: no rule lives here (spec 3.5).
 */
export function createCombatView(
  level: LevelConfig,
  scene: THREE.Scene,
  reducedFlash = false,
  light: BlastLight | null = null,
): View {
  const sites = level.aliens ?? [];
  const wreckage = new THREE.Group();
  scene.add(wreckage);
  const slot = (id: string, kind: AlienState['kind']): AlienSlot => {
    const model = createAlienModel(kind);
    model.group.visible = false;
    const shot = createBeam(SHOT_COLOR, 0.08);
    scene.add(model.group, shot);
    const wreck = createWreck(level, [...model.group.children], wreckage, DEBRIS_AIR_SECONDS);
    return { id, model, shot, shotTime: 0, shotTo: null, wreck };
  };
  const slots: AlienSlot[] = sites.map((site) => slot(site.id, site.kind));
  // The Warlord's drones are not sites: they take spare slots as they appear (spec 18.8).
  const spare = level.boss ? Array.from({ length: SPARE_DRONES }, () => slot('', 'drone')) : [];
  slots.push(...spare);
  const fire = createBeam(FIRE_COLOR, 0.1);
  scene.add(fire);
  const blasts = slots.length > 0 ? createBlasts(scene, FIREBALLS, reducedFlash) : [];
  let nextBlast = 0;
  const center = new THREE.Vector3();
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
      const extras = state.aliens.filter((alien) => !sites.some((site) => site.id === alien.id));
      spare.forEach((each, i) => (each.id = extras[i]?.id ?? ''));
      wreckage.visible = shown;
      for (const blast of blasts) updateBlast(blast, seconds, BLAST_SECONDS);
      for (const slot of slots) {
        const alien = alienOf(frame, slot.id);
        const { group, glow } = slot.model;
        slot.wreck.update(frame);
        group.visible = shown && alien !== undefined && alien.alive;
        if (alien && group.visible) {
          group.position.set(alien.x, alien.y, alien.z);
          if (alien.kind === 'drone') group.rotation.y -= DRONE_TURN * seconds;
          else group.lookAt(frame.lander.x, alien.y, frame.lander.z);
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
    onEvents(events, frame) {
      for (const event of events) {
        if (event.type !== 'AlienFired' && event.type !== 'AlienDestroyed') continue;
        const slot = slots.find((candidate) => candidate.id === event.id);
        if (!slot) continue;
        if (event.type === 'AlienDestroyed') {
          explode(slot, alienOf(frame, slot.id), event.kind);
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
        slot.wreck.reset();
      }
      blasts.forEach(resetBlast);
    },
  };

  /** The alien's parts fly apart under a fireball and a flash (spec 18.11, D-69). */
  function explode(slot: AlienSlot, alien: AlienState | undefined, kind: AlienKind): void {
    const { group } = slot.model;
    if (alien) group.position.set(alien.x, alien.y, alien.z);
    center.copy(group.position);
    slot.wreck.burst(center, DEBRIS_SPEED);
    const blast = blasts[nextBlast];
    nextBlast = (nextBlast + 1) % blasts.length;
    if (blast) {
      blast.time = 0;
      blast.fireball.start(center.x, center.y, center.z, BLAST_SCALE[kind]);
    }
    light?.flash(center, BLAST_LIGHT, BLAST_RANGE, BLAST_LIGHT_SECONDS);
  }
}

/** Room for the bolts in flight: each fighter has at most a couple of fans at once (spec 19.6). */
const BOLTS_PER_FIGHTER = 2 * ORBIT_VARIETY.FIGHTER_FAN_BOLTS;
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
        // A diving fighter glows fully until it leaves (spec 19.6).
        const charged = now.dive
          ? 1
          : now.charge > 0
            ? 1 - now.charge / state.combat.FIGHTER_CHARGE
            : 0;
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

/** The Warlord's explosion: as long as the lander's, and larger (D-69). */
/** The fireball's size for each metre of the Warlord's hit radius. */
const WARLORD_BLAST_PER_RADIUS = 0.7;
const WARLORD_DEBRIS_SPEED = 12;
const WARLORD_DEBRIS_AIR_SECONDS = 12;
const WARLORD_LIGHT = 400;
const WARLORD_LIGHT_RANGE = 90;
/** The light fades over this share of the explosion, as the lander's does. */
const WARLORD_LIGHT_SHARE = 0.4;
const VOLLEY_SECONDS = 0.25;
const KEY_SPIN = 1;
const WARLORD_TURN = 0.25;

/** The Warlord of level 24, its shield, its volleys, the fire at it and the key (spec 18.11). */
export function createWarlordView(
  level: LevelConfig,
  scene: THREE.Scene,
  reducedFlash = false,
  light: BlastLight | null = null,
): View {
  if (!level.boss) return { update() {} };
  // Built on the first frame with a Warlord, at the hit radius the simulation gives it.
  let model: WarlordModel | null = null;
  let wreck: Wreck | null = null;
  const wreckage = new THREE.Group();
  const [blast] = createBlasts(scene, 1, reducedFlash);
  scene.add(wreckage);
  const center = new THREE.Vector3();
  const volley = Array.from({ length: VOLLEY_BEAMS }, () => createBeam(SHOT_COLOR, 0.12));
  const fire = createBeam(FIRE_COLOR, 0.1);
  const key = createKeyModel();
  key.visible = false;
  scene.add(fire, key, ...volley);
  let volleyTime = 0;
  let volleyAt: Point[] = [];

  return {
    update(frame) {
      const { state, seconds, terrainFade } = frame;
      const shown = frame.onPlanet && terrainFade > 0;
      const warlord = state.warlord;
      if (!model && warlord) {
        model = createWarlordModel(state.bossConstants.BOSS_RADIUS);
        scene.add(model.group);
        // The parts of its body, scaled to its radius; the shield bubble is not a part.
        const shield = model.shield;
        const parts = model.group.children
          .filter((child) => child !== shield)
          .flatMap((body) => [...body.children]);
        wreck = createWreck(level, parts, wreckage, WARLORD_DEBRIS_AIR_SECONDS);
      }
      wreckage.visible = shown;
      wreck?.update(frame);
      if (blast) updateBlast(blast, seconds, state.constants.EXPLOSION_TIME);
      if (model) {
        model.group.visible = shown && warlord !== null && warlord.alive;
        if (warlord && model.group.visible) {
          model.group.position.set(warlord.x, warlord.y, warlord.z);
          model.group.rotation.y += WARLORD_TURN * seconds;
          model.shield.visible = warlord.alive && warlord.shieldDown <= 0;
          const charge = state.bossConstants.BOSS_CHARGE;
          const charged = warlord.charge > 0 ? 1 - warlord.charge / charge : 0;
          model.glow.emissiveIntensity = GLOW_IDLE + (GLOW_CHARGED - GLOW_IDLE) * charged;
        }
      }

      volleyTime = Math.max(0, volleyTime - seconds);
      volley.forEach((beam, i) => {
        const to = volleyAt[i];
        beam.visible = shown && volleyTime > 0 && warlord !== null && to !== undefined;
        if (beam.visible && warlord && to) stretch(beam, warlord, to);
      });

      fire.visible = shown && state.firing && state.target === WARLORD_TARGET && warlord !== null;
      if (fire.visible && warlord) {
        const from = {
          x: frame.lander.x,
          y: frame.lander.y + state.constants.LANDER_CENTER_HEIGHT,
          z: frame.lander.z,
        };
        stretch(fire, from, warlord);
      }

      const dropped = state.wormholeKey;
      key.visible = shown && dropped !== null && !dropped.collected;
      if (dropped && key.visible) {
        key.position.set(dropped.x, dropped.y, dropped.z);
        key.rotation.y += KEY_SPIN * seconds;
      }
    },
    onEvents(events, frame) {
      for (const event of events) {
        if (event.type === 'BossFired') {
          volleyAt = event.at;
          volleyTime = VOLLEY_SECONDS;
        }
        if (event.type === 'BossDefeated') explode(frame);
      }
    },
    reset() {
      volleyTime = 0;
      wreck?.reset();
      if (blast) resetBlast(blast);
    },
  };

  /** The Warlord's parts fly apart under a fireball and a flash (spec 18.11, D-69). */
  function explode(frame: Frame): void {
    const warlord = frame.state.warlord;
    if (!model || !warlord) return;
    model.group.position.set(warlord.x, warlord.y, warlord.z);
    center.copy(model.group.position);
    wreck?.burst(center, WARLORD_DEBRIS_SPEED);
    const radius = frame.state.bossConstants.BOSS_RADIUS;
    if (blast) {
      blast.time = 0;
      blast.fireball.start(center.x, center.y, center.z, radius * WARLORD_BLAST_PER_RADIUS);
    }
    const seconds = frame.state.constants.EXPLOSION_TIME * WARLORD_LIGHT_SHARE;
    light?.flash(center, WARLORD_LIGHT, WARLORD_LIGHT_RANGE, seconds);
  }
}
