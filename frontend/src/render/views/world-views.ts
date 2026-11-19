import * as THREE from 'three';
import type { AsteroidKind, LevelConfig } from '../../content/types';
import { LAUNCH, launchProgress } from '../../content/launch';
import { WORLD_LOOKS } from '../../content/worlds';
import { atmosphereAt, skyColorAt } from '../calc/atmosphere';
import { smoothstep } from '../calc/camera';
import { hexToLinear } from '../calc/color-ramp';
import { interpolatePosition } from '../calc/interpolate';
import { bayDistance, cradleRelease, distanceToFly, gangwayOut } from '../calc/launch-view';
import { planetOrbitOffset } from '../calc/orbit-view';
import { planetFrame } from '../calc/planet-anchor';
import type { View } from '../frame';
import { createLaunchBayModel } from '../models/launch-bay';
import {
  ASTEROID_SHAPES,
  createAsteroidGeometries,
  createAsteroidMaterial,
  createPirateModel,
} from '../models/obstacles';
import { createPlanetModel } from '../models/planet';

// The planet sinks under the patch, and the icosphere further under the cap (spec 9.3).
const PATCH_SINK = 5;
const SPHERE_SINK = 8;
const STAR_COUNT = 3000;
const STAR_DISTANCE = 15000;
const ORBIT_FOG = { near: 100000, far: 200000 };
const ASTEROID_KINDS: readonly AsteroidKind[] = ['rock', 'pebble', 'boulder', 'shard'];
const MAX_STEP_JUMP = 20;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const SIGNAL_RED = 0xff2a1a;
const SIGNAL_GREEN = 0x35ff6a;
const SIGNAL_RED_LEVEL = 0.8;
const SIGNAL_GREEN_LEVEL = 2.5;
const SIGNAL_GREEN_SIZE = 1.15;
const NIGHT_LIGHT = 0.45;

export interface PlanetView extends View {
  /** The planet's group, which the cap joins (spec 9.2). */
  group: THREE.Group;
}

/** The planet: far away in orbit, then anchored under the lander, beneath the patch (spec 9.3). */
export function createPlanetView(
  level: LevelConfig,
  scene: THREE.Scene,
  planetDetail?: number,
): PlanetView {
  const { group, atmosphereMaterial, surface, atmosphere } = createPlanetModel(level, planetDetail);
  scene.add(group);
  const orbitQuaternion = group.quaternion.clone();
  const basis = new THREE.Matrix4();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const forward = new THREE.Vector3();
  return {
    group,
    update({ state, lander, onPlanet, terrainFade }) {
      if (!onPlanet) {
        const progress = Math.min(1, state.orbit.distance / state.orbit.goal);
        const offset = planetOrbitOffset(lander.x, lander.y, progress, level.radius);
        group.position.set(offset.x, offset.y, offset.z);
        group.quaternion.copy(orbitQuaternion);
        surface.position.y = 0;
        surface.visible = true;
        atmosphere.visible = true;
        atmosphereMaterial.uniforms.opacity!.value = 1;
        return;
      }
      const air = atmosphereAt(lander.y, state.constants.START_ALTITUDE);
      // The tangent point follows the lander, so the sphere agrees with the flat world there.
      const frame = planetFrame(level, lander.x, lander.z);
      basis.makeBasis(
        right.set(...frame.right),
        up.set(...frame.up),
        forward.set(...frame.forward),
      );
      group.quaternion.setFromRotationMatrix(basis.transpose());
      group.position.set(lander.x, -level.radius - PATCH_SINK * terrainFade, lander.z);
      surface.position.y = -SPHERE_SINK;
      surface.visible = air.planetVisible;
      atmosphere.visible = air.planetVisible;
      atmosphereMaterial.uniforms.opacity!.value = air.shellOpacity;
    },
  };
}

/** Sky color, fog and stars. The fog exists from the start, to avoid a recompile (spec 10.1). */
export function createSkyView(level: LevelConfig, scene: THREE.Scene, camera: THREE.Camera): View {
  const sky = hexToLinear(level.sky.bottom);
  const background = new THREE.Color(0, 0, 0);
  const fog = new THREE.Fog(0x000000, ORBIT_FOG.near, ORBIT_FOG.far);
  scene.background = background;
  scene.fog = fog;

  const starPositions = new Float32Array(STAR_COUNT * 3);
  const direction = new THREE.Vector3();
  for (let i = 0; i < STAR_COUNT; i++) {
    direction.randomDirection().multiplyScalar(STAR_DISTANCE);
    starPositions.set([direction.x, direction.y, direction.z], i * 3);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  // Fog would hide the stars unless their material turns it off.
  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.5,
    sizeAttenuation: false,
    fog: false,
    transparent: true,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  scene.add(stars);

  const look = WORLD_LOOKS[level.worldType];
  // The night side is drawn with a darker light (spec 18.4).
  const night = level.weather?.night ? NIGHT_LIGHT : 1;
  scene.add(
    new THREE.HemisphereLight(
      look.ambient.sky,
      look.ambient.ground,
      look.ambient.intensity * night,
    ),
  );
  const sun = new THREE.DirectionalLight(look.sun.color, look.sun.intensity * night);
  sun.position.set(100, 80, 60);
  scene.add(sun);

  return {
    update({ state, lander, onPlanet }) {
      stars.position.copy(camera.position);
      if (!onPlanet) {
        background.setRGB(0, 0, 0);
        fog.color.setRGB(0, 0, 0);
        fog.near = ORBIT_FOG.near;
        fog.far = ORBIT_FOG.far;
        starMaterial.opacity = 1;
        stars.visible = true;
        return;
      }
      const air = atmosphereAt(lander.y, state.constants.START_ALTITUDE);
      const [r, g, b] = skyColorAt(sky, air.k);
      background.setRGB(r, g, b);
      fog.color.setRGB(r, g, b);
      fog.near = air.fogNear;
      fog.far = air.fogFar;
      starMaterial.opacity = air.starOpacity;
      stars.visible = air.starOpacity > 0;
    },
  };
}

/** The inside of the mothership, moving back past the lander during the launch (spec 5.1). */
export function createLaunchBayView(scene: THREE.Scene): View {
  const bay = createLaunchBayModel();
  const { group, doors, signalLights } = bay;
  scene.add(group);
  return {
    update({ state }) {
      group.visible = state.phase === 'DEPARTURE';
      if (!group.visible) return;
      const c = state.constants;
      const { door, greenLights, exit } = launchProgress(state.phaseTime, c.DEPARTURE_TIME);

      group.position.z = bayDistance(exit, c.FORWARD_SPEED, LAUNCH.exitSeconds);
      const open = smoothstep(door, 0, 1);
      for (const leaf of doors) leaf.mesh.position.x = leaf.closedX + leaf.slide * open;
      bay.setGangway(gangwayOut(state.phaseTime, c.DEPARTURE_TIME));
      bay.setRelease(cradleRelease(state.phaseTime, c.DEPARTURE_TIME));
      signalLights.forEach(({ mesh, material }, i) => {
        const green = i < greenLights;
        // Brighter and larger, because color cannot be the only signal (spec 10.3).
        material.emissive.setHex(green ? SIGNAL_GREEN : SIGNAL_RED);
        material.emissiveIntensity = green ? SIGNAL_GREEN_LEVEL : SIGNAL_RED_LEVEL;
        mesh.scale.setScalar(green ? SIGNAL_GREEN_SIZE : 1);
      });
    },
  };
}

/** Asteroids and pirates. Their meshes are pooled and follow the state by index. */
export function createObstaclesView(level: LevelConfig, scene: THREE.Scene): View {
  // Only the kinds the level can draw are built (spec 19.6).
  const mix = level.orbit.asteroidMix ?? { rock: 1 };
  const used = ASTEROID_KINDS.filter((kind) => (mix[kind] ?? 0) > 0 || kind === 'rock');
  const looks = new Map(
    used.map((kind) => [
      kind,
      {
        geometries: createAsteroidGeometries(ASTEROID_SHAPES[kind], kind),
        material: createAsteroidMaterial(kind),
      },
    ]),
  );
  const rock = looks.get('rock')!;
  const asteroids = Array.from({ length: level.orbit.asteroids }, (_, i) => {
    const mesh = new THREE.Mesh(rock.geometries[i % ASTEROID_SHAPES.rock], rock.material);
    scene.add(mesh);
    return {
      mesh,
      kind: 'rock' as AsteroidKind,
      spin: new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1),
      turn: 0,
    };
  });
  const axis = new THREE.Vector3();
  const twist = new THREE.Quaternion();
  const pirates = Array.from({ length: level.orbit.pirates }, (_, i) => {
    const model = createPirateModel(i % 2);
    model.visible = false;
    scene.add(model);
    return model;
  });
  const lookTarget = new THREE.Vector3();

  return {
    update({ state, previous, alpha, seconds, onPlanet }) {
      const showing = !onPlanet;
      // During the launch they wait further away, so that their approach starts smoothly.
      const back =
        state.phase === 'DEPARTURE'
          ? distanceToFly(
              launchProgress(state.phaseTime, state.constants.DEPARTURE_TIME).exit,
              state.constants.FORWARD_SPEED,
              LAUNCH.exitSeconds,
            )
          : 0;
      asteroids.forEach((asteroid, i) => {
        const { mesh, spin } = asteroid;
        const now = state.orbit.asteroids[i];
        mesh.visible = showing && now !== undefined;
        if (!now || !showing) return;
        const kind = now.kind ?? 'rock';
        if (kind !== asteroid.kind) {
          const look = looks.get(kind) ?? rock;
          mesh.geometry = look.geometries[i % look.geometries.length]!;
          mesh.material = look.material;
          asteroid.kind = kind;
        }
        const before = previous.orbit.asteroids[i] ?? now;
        const at = interpolatePosition(before, now, alpha, MAX_STEP_JUMP);
        mesh.position.set(at.x, at.y, at.z - back);
        const stretch = now.stretch ?? 1;
        if (stretch > 1 && now.axisX !== undefined) {
          // A shard lies along its axis and turns only about it, as it is hit (spec 19.1).
          mesh.scale.set(now.scale, now.scale * stretch, now.scale);
          asteroid.turn += spin.x * seconds;
          axis.set(now.axisX, now.axisY ?? 0, now.axisZ ?? 0);
          mesh.quaternion.setFromUnitVectors(UP_AXIS, axis);
          mesh.quaternion.multiply(twist.setFromAxisAngle(UP_AXIS, asteroid.turn));
          return;
        }
        mesh.scale.setScalar(now.scale);
        mesh.rotation.x += spin.x * seconds;
        mesh.rotation.y += spin.y * seconds;
      });
      pirates.forEach((model, i) => {
        const now = state.orbit.pirates[i];
        model.visible = showing && now?.active === true;
        if (!now?.active || !showing) return;
        const before = previous.orbit.pirates[i] ?? now;
        const at = interpolatePosition(before, now, alpha, MAX_STEP_JUMP);
        model.position.set(at.x, at.y, at.z);
        model.lookAt(lookTarget.set(at.x + now.vx, at.y + now.vy, at.z + now.vz));
      });
    },
  };
}
