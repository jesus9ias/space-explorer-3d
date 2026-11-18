import * as THREE from 'three';
import { launchProgress } from '../../content/launch';
import { mineralByKind } from '../../content/minerals';
import type { LevelConfig } from '../../content/types';
import { isInWater } from '../../core/flight/flight';
import type { ItemState, MineralState } from '../../core/mission/types';
import { groundY, seaHeight } from '../../core/terrain/terrain';
import { cameraBlend, chaseCameraHeight, CHASE_BACK, TOP_VIEW_UP } from '../calc/camera';
import { launchCamera, orbitCamera, orbitLanderPose } from '../calc/launch-view';
import { nearestSites } from '../calc/nearest-sites';
import type { Frame, View } from '../frame';
import { createLanderModel } from '../models/lander';
import { createMineralModel } from '../models/minerals';
import {
  createBeacon,
  createCrystalModel,
  createFireball,
  createLandingShadow,
  createLaserBeam,
  createRadarRing,
} from '../models/markers';

const THRUSTER_COLOR = 0xff6600;
const TURBINE_COLOR = 0x3399ff;
const DEBRIS_SPEED = 9;
const CENTER_OF_PARTS = new THREE.Vector3(0, 1, 0);
const CRYSTAL_LIGHT = 30;
const CRYSTAL_LIGHT_RANGE = 30;
const CRYSTAL_LIGHT_HEIGHT = 1;
/**
 * Every point light costs every lit pixel, even far out of its range, so they are shared:
 * only the crystals nearest the lander glow on the ground. The number never changes, because
 * adding a light would recompile the materials.
 */
const CRYSTAL_LIGHTS = 2;
const ITEM_COLOR = 0xffd24d;
const ITEM_EMISSIVE = 0xcc8800;
const BEACON_HEIGHT = 30;
const RING_SECONDS = 1;
const EXPLOSION_LIGHT = 300;

/** How fast the flame grows when the engine lights for the exit. */
const IGNITION_RATE = 6;

interface Debris {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  resting: boolean;
}

/** The lander: flame, tilt, blinking and its parts flying apart when it explodes (spec 5.6). */
export function createLanderView(level: LevelConfig, scene: THREE.Scene): View {
  const { group, glowMaterial, flame, light } = createLanderModel();
  scene.add(group);

  const parts = group.children.filter(
    (child): child is THREE.Mesh => child instanceof THREE.Mesh && child !== flame,
  );
  const home = parts.map((mesh) => ({
    position: mesh.position.clone(),
    quaternion: mesh.quaternion.clone(),
  }));
  let debris: Debris[] | null = null;
  const random = (min: number, max: number) => min + Math.random() * (max - min);

  function breakApart(): void {
    debris = parts.map((mesh) => {
      const velocity = mesh.position.clone().sub(CENTER_OF_PARTS);
      if (velocity.lengthSq() < 0.01) velocity.randomDirection();
      velocity.normalize().multiplyScalar(random(DEBRIS_SPEED * 0.4, DEBRIS_SPEED));
      velocity.y += random(0, DEBRIS_SPEED * 0.5);
      return {
        mesh,
        velocity,
        spin: new THREE.Vector3(random(-6, 6), random(-6, 6), random(-6, 6)),
        resting: false,
      };
    });
  }

  function updateDebris({ state, seconds, onPlanet, lander }: Frame): void {
    const gravity = onPlanet ? state.constants.BASE_GRAVITY * level.gravity : 0;
    for (const piece of debris ?? []) {
      if (piece.resting) continue;
      piece.velocity.y -= gravity * seconds;
      piece.mesh.position.addScaledVector(piece.velocity, seconds);
      piece.mesh.rotation.x += piece.spin.x * seconds;
      piece.mesh.rotation.y += piece.spin.y * seconds;
      piece.mesh.rotation.z += piece.spin.z * seconds;
      if (onPlanet) {
        const floor =
          groundY(
            level,
            state.craters,
            lander.x + piece.mesh.position.x,
            lander.z + piece.mesh.position.z,
          ) -
          lander.y +
          0.1;
        if (piece.mesh.position.y < floor && piece.velocity.y < 0) {
          piece.mesh.position.y = floor;
          piece.resting = true;
        }
      }
    }
  }

  return {
    update(frame) {
      const { state, lander } = frame;
      const c = state.constants;
      const exploded = state.phase === 'EXPLODING' || state.phase === 'FAILED';

      if (exploded) {
        if (state.failure === 'stranded' || state.failure === 'battery') {
          group.visible = true;
          flame.visible = false;
          return;
        }
        if (!debris) breakApart();
        // A hit's blink may have just hidden the model.
        group.visible = true;
        flame.visible = false;
        updateDebris(frame);
        const progress = state.phaseTime / c.EXPLOSION_TIME;
        light.color.setHex(0xffaa55);
        light.intensity =
          state.phase === 'EXPLODING' ? EXPLOSION_LIGHT * Math.max(0, 1 - progress * 2.5) : 0;
        light.distance = 60;
        return;
      }

      const { vx, vy, vz, parked } = state.lander;

      if (!frame.onPlanet) {
        const pose = orbitLanderPose(lander.x, lander.y, lander.z, vx, vy, c.LANDER_CENTER_HEIGHT);
        group.position.set(pose.x, pose.y, pose.z);
        group.rotation.set(pose.pitch, 0, pose.roll, pose.order);
        group.visible = state.invulnerable <= 0 || Math.floor(state.invulnerable * 10) % 2 === 0;

        if (state.phase === 'DEPARTURE') {
          const { exit } = launchProgress(state.phaseTime, c.DEPARTURE_TIME);
          flame.visible = exit > 0;
          flame.scale.y = Math.min(1, exit * IGNITION_RATE);
          light.intensity = exit > 0 ? 4 : 1;
          light.color.setHex(THRUSTER_COLOR);
          glowMaterial.emissive.setHex(THRUSTER_COLOR);
          return;
        }

        flame.visible = true;
        flame.scale.y = state.boosting ? 1.6 : 1;
        light.intensity = state.boosting ? 10 : 4;
        light.color.setHex(THRUSTER_COLOR);
        glowMaterial.emissive.setHex(THRUSTER_COLOR);
        return;
      }

      group.visible = true;
      group.position.set(lander.x, lander.y, lander.z);
      group.rotation.set(parked ? 0 : vz * 0.03, 0, parked ? 0 : -vx * 0.03, 'XYZ');
      const firing = state.propulsion;
      flame.visible = firing !== null;
      flame.scale.y = 1;
      light.intensity = firing ? 12 : 1;
      const color = firing === 'turbines' ? TURBINE_COLOR : THRUSTER_COLOR;
      light.color.setHex(color);
      glowMaterial.emissive.setHex(color);
      glowMaterial.emissiveIntensity = 1 + light.intensity * 0.2;
    },
    reset() {
      debris = null;
      parts.forEach((mesh, i) => {
        mesh.position.copy(home[i]!.position);
        mesh.quaternion.copy(home[i]!.quaternion);
      });
      light.distance = 10;
      light.color.setHex(THRUSTER_COLOR);
    },
  };
}

interface SiteModel {
  crystal: ReturnType<typeof createCrystalModel>;
  beacon: THREE.Mesh;
  lightColor: THREE.Color;
}

interface LitSite {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
}

/** Minerals and items, with their beacons. */
export function createSitesView(level: LevelConfig, scene: THREE.Scene): View {
  const place = (
    crystal: SiteModel['crystal'],
    color: THREE.ColorRepresentation,
    beaconColor?: THREE.ColorRepresentation,
  ): SiteModel => {
    const beacon = createBeacon(beaconColor);
    scene.add(crystal.group, beacon);
    return { crystal, beacon, lightColor: new THREE.Color(color) };
  };
  const minerals = level.minerals.map((site) =>
    place(createMineralModel(site.mineralKind), mineralByKind(site.mineralKind).color),
  );
  // Optional items share one clearly different look (spec 9.1).
  const items = level.items.map(() =>
    place(createCrystalModel(ITEM_COLOR, ITEM_EMISSIVE), ITEM_COLOR, ITEM_COLOR),
  );
  const lights = Array.from({ length: CRYSTAL_LIGHTS }, () => {
    const light = new THREE.PointLight(0xffffff, 0, CRYSTAL_LIGHT_RANGE, 1.2);
    scene.add(light);
    return light;
  });

  function updateSite(
    model: SiteModel,
    site: MineralState | ItemState | undefined,
    { state, seconds, terrainFade }: Frame,
    lit: LitSite[],
  ): void {
    const { crystal, beacon, lightColor } = model;
    // A carried mineral shows in its carrier's cage before it falls (spec 18.11).
    const showCrystal =
      site !== undefined &&
      terrainFade > 0 &&
      (site.exposed || site.type === 'carried') &&
      !site.collected;
    crystal.shapes.forEach((shape) => {
      shape.visible = showCrystal;
    });
    if (site && showCrystal) {
      crystal.group.position.set(site.x, site.y, site.z);
      crystal.group.rotation.y += seconds;
      lit.push({ x: site.x, y: site.y, z: site.z, color: lightColor });
    }
    beacon.visible = site !== undefined && site.beaconTime > 0 && !site.collected;
    if (site && beacon.visible) {
      beacon.position.set(
        site.x,
        groundY(level, state.craters, site.x, site.z) + BEACON_HEIGHT,
        site.z,
      );
    }
  }

  return {
    update(frame) {
      const lit: LitSite[] = [];
      minerals.forEach((model, i) => updateSite(model, frame.state.minerals[i], frame, lit));
      items.forEach((model, i) => {
        const id = level.items[i]!.id;
        updateSite(
          model,
          frame.state.items.find((item) => item.id === id),
          frame,
          lit,
        );
      });
      const nearest = nearestSites(lit, frame.lander.x, frame.lander.z, lights.length);
      lights.forEach((light, i) => {
        const site = nearest[i];
        light.intensity = site ? CRYSTAL_LIGHT : 0;
        if (site) {
          light.position.set(site.x, site.y + CRYSTAL_LIGHT_HEIGHT, site.z);
          light.color.copy(site.color);
        }
      });
    },
  };
}

/** Radar ring, laser beam, landing shadow and fireball. */
export function createEffectsView(
  level: LevelConfig,
  scene: THREE.Scene,
  reducedFlash = false,
): View {
  const ring = createRadarRing();
  const beam = createLaserBeam();
  const shadow = createLandingShadow();
  const fireball = createFireball(reducedFlash);
  scene.add(ring, beam, shadow, fireball.group);
  const up = new THREE.Vector3(0, 1, 0);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  let ringTime = -1;
  let exploded = false;

  return {
    onEvents(events, { lander }) {
      if (events.some((event) => event.type === 'RadarPulse')) {
        ringTime = 0;
        ring.position.set(lander.x, lander.y + 0.3, lander.z);
        ring.visible = true;
      }
    },
    update({ state, lander, seconds, onPlanet }) {
      const c = state.constants;

      if (ringTime >= 0) {
        ringTime += seconds;
        const k = ringTime / RING_SECONDS;
        ring.scale.setScalar(Math.max(0.01, k * state.params.radarRadius));
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
        if (k >= 1) {
          ringTime = -1;
          ring.visible = false;
        }
      }

      beam.visible = state.lasing;
      if (state.lasing) {
        from.set(lander.x, lander.y + 0.6, lander.z + 0.6);
        to.set(lander.x, groundY(level, state.craters, lander.x, lander.z + 1.3), lander.z + 1.3);
        beam.position.copy(from).add(to).multiplyScalar(0.5);
        beam.scale.y = from.distanceTo(to);
        beam.quaternion.setFromUnitVectors(up, to.sub(from).normalize());
      }

      const ground = onPlanet ? groundY(level, state.craters, lander.x, lander.z) : 0;
      const live =
        state.phase === 'DESCENT' || state.phase === 'SURFACE' || state.phase === 'ESCAPE';
      shadow.visible = onPlanet && live && lander.y - ground > 1 && !isInWater(level, lander.y, c);
      if (shadow.visible) {
        const floor = level.liquid === 'none' ? ground : Math.max(ground, seaHeight(level));
        shadow.position.set(lander.x, floor + 0.2, lander.z);
      }

      if (state.phase === 'EXPLODING') {
        if (!exploded) {
          exploded = true;
          fireball.start(lander.x, lander.y + 1, lander.z);
        }
        fireball.update(seconds, state.phaseTime / c.EXPLOSION_TIME);
      }
    },
    reset() {
      exploded = false;
      ringTime = -1;
      ring.visible = false;
      fireball.hide();
    },
  };
}

/** The camera for each phase, blending between chase and top view (spec 9.3). */
export function createCameraView(
  level: LevelConfig,
  camera: THREE.PerspectiveCamera,
  reducedMotion: boolean,
): View {
  const target = new THREE.Vector3();
  const topUp = new THREE.Vector3(0, 0, -1);
  const worldUp = new THREE.Vector3(0, 1, 0);
  const chase = new THREE.Vector3();
  const top = new THREE.Vector3();
  const FOLLOW_RATE = 5;
  const SHAKE = 0.5;
  // The Warlord's fall shakes the camera briefly, and no other alien's does (D-69).
  const BOSS_SHAKE = 0.6;
  const BOSS_SHAKE_SECONDS = 1.2;
  let base: THREE.Vector3 | null = null;
  let bossShake = 0;
  const shakeOffset = new THREE.Vector3();
  const jitter = () => Math.random() * 2 - 1;

  return {
    onEvents(events) {
      if (!reducedMotion && events.some((event) => event.type === 'BossDefeated')) {
        bossShake = BOSS_SHAKE_SECONDS;
      }
    },
    reset() {
      bossShake = 0;
    },
    update(frame) {
      const { state, lander, seconds, onPlanet } = frame;
      const c = state.constants;
      // Last frame's shake comes off first, so that the follow below never drifts with it.
      camera.position.sub(shakeOffset);
      shakeOffset.set(0, 0, 0);

      if (state.phase === 'EXPLODING' || state.phase === 'FAILED') {
        base ??= camera.position.clone();
        const shake = reducedMotion
          ? 0
          : Math.max(0, 1 - (state.phaseTime / c.EXPLOSION_TIME) * 2) * SHAKE;
        const off = () => (Math.random() * 2 - 1) * (state.phase === 'EXPLODING' ? shake : 0);
        camera.position.set(base.x + off(), base.y + off(), base.z + off());
        return;
      }
      base = null;

      if (!onPlanet) {
        const pose =
          state.phase === 'DEPARTURE'
            ? launchCamera(launchProgress(state.phaseTime, c.DEPARTURE_TIME).exit)
            : orbitCamera(lander.x, lander.y);
        camera.up.copy(worldUp);
        camera.position.set(pose.x, pose.y, pose.z);
        camera.lookAt(pose.lookX, pose.lookY, pose.lookZ);
        return;
      }

      const groundAt = (x: number, z: number) => groundY(level, state.craters, x, z);
      const altitude = lander.y - groundAt(lander.x, lander.z);
      const k = cameraBlend(altitude);
      chase.set(
        lander.x,
        chaseCameraHeight(lander.y, lander.z, groundAt, lander.x),
        lander.z + CHASE_BACK,
      );
      top.set(lander.x, lander.y + TOP_VIEW_UP, lander.z);
      target.copy(chase).lerp(top, k);

      if (state.phase === 'ENTRY' || state.phase === 'DESCENT') camera.position.copy(target);
      else camera.position.lerp(target, Math.min(1, FOLLOW_RATE * seconds));

      camera.up.copy(worldUp).lerp(topUp, k).normalize();
      camera.lookAt(lander.x, lander.y + 1.5 * (1 - k), lander.z);

      if (bossShake > 0) {
        bossShake = Math.max(0, bossShake - seconds);
        const amount = (bossShake / BOSS_SHAKE_SECONDS) * BOSS_SHAKE;
        shakeOffset.set(jitter(), jitter(), jitter()).multiplyScalar(amount);
        camera.position.add(shakeOffset);
      }
    },
  };
}
