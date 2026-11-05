import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { WORLD_LOOKS } from '../../content/worlds';
import { atmosphereAt, skyColorAt } from '../calc/atmosphere';
import { hexToLinear } from '../calc/color-ramp';
import { interpolatePosition } from '../calc/interpolate';
import { planetOrbitOffset } from '../calc/orbit-view';
import type { View } from '../frame';
import { createMothershipModel } from '../models/mothership';
import { createAsteroidGeometries, createPirateModel } from '../models/obstacles';
import { createPlanetModel } from '../models/planet';

const TERRAIN_SINK = 15;
const STAR_COUNT = 3000;
const STAR_DISTANCE = 15000;
const ORBIT_FOG = { near: 100000, far: 200000 };
const ASTEROID_SHAPES = 6;
const MAX_STEP_JUMP = 20;

/** The planet: far away in orbit, then under the terrain patch (spec 9.3). */
export function createPlanetView(
  level: LevelConfig,
  scene: THREE.Scene,
  planetDetail?: number,
): View {
  const { group, atmosphereMaterial } = createPlanetModel(level, planetDetail);
  scene.add(group);
  return {
    update({ state, lander, onPlanet, terrainFade }) {
      if (!onPlanet) {
        const progress = Math.min(1, state.orbit.distance / state.orbit.goal);
        const offset = planetOrbitOffset(lander.x, lander.y, progress, level.radius);
        group.position.set(offset.x, offset.y, offset.z);
        group.visible = true;
        atmosphereMaterial.uniforms.opacity!.value = 1;
        return;
      }
      const air = atmosphereAt(lander.y, state.constants.START_ALTITUDE);
      group.position.set(0, -level.radius - TERRAIN_SINK * terrainFade, 0);
      group.visible = air.planetVisible;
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
  scene.add(
    new THREE.HemisphereLight(look.ambient.sky, look.ambient.ground, look.ambient.intensity),
  );
  const sun = new THREE.DirectionalLight(look.sun.color, look.sun.intensity);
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

/** The mothership the lander leaves behind. */
export function createMothershipView(scene: THREE.Scene): View {
  const start = new THREE.Vector3(-6, 0.5, -3);
  const drift = new THREE.Vector3(-2, 0.5, -3);
  const model = createMothershipModel();
  scene.add(model);
  return {
    update({ state, onPlanet }) {
      const c = state.constants;
      if (onPlanet || state.phase === 'EXPLODING' || state.phase === 'FAILED') {
        model.visible = false;
        return;
      }
      if (state.phase === 'DEPARTURE') {
        model.visible = true;
        model.position.copy(start).addScaledVector(drift, state.phaseTime);
        model.rotation.y = 0.1 * state.phaseTime;
        return;
      }
      // In orbit it falls behind at the speed the lander flies.
      const z = start.z + drift.z * c.DEPARTURE_TIME + c.FORWARD_SPEED * state.phaseTime;
      model.position.z = z;
      model.visible = z < 30;
    },
  };
}

/** Asteroids and pirates. Their meshes are pooled and follow the state by index. */
export function createObstaclesView(level: LevelConfig, scene: THREE.Scene): View {
  const geometries = createAsteroidGeometries(ASTEROID_SHAPES);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const asteroids = Array.from({ length: level.orbit.asteroids }, (_, i) => {
    const mesh = new THREE.Mesh(geometries[i % ASTEROID_SHAPES], material);
    scene.add(mesh);
    return {
      mesh,
      spin: new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1),
    };
  });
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
      asteroids.forEach(({ mesh, spin }, i) => {
        const now = state.orbit.asteroids[i];
        mesh.visible = showing && now !== undefined;
        if (!now || !showing) return;
        const before = previous.orbit.asteroids[i] ?? now;
        const at = interpolatePosition(before, now, alpha, MAX_STEP_JUMP);
        mesh.position.set(at.x, at.y, at.z);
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
