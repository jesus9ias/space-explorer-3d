import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import { WORLD_LOOKS } from '../../content/worlds';
import { ambienceOpacity, softDotPixels, wrapAround } from '../calc/ambience';
import type { View } from '../frame';

const BOX_SIZE = 70;
const BOX_HEIGHT = 40;
const RENDER_ORDER = 3;
const DOT_PIXELS = 16;

/** The air of the world: particles in a box that follows the lander (spec 9.1). */
export function createAmbienceView(
  level: LevelConfig,
  scene: THREE.Scene,
  reducedMotion: boolean,
  density = 1,
): View {
  const { particles } = WORLD_LOOKS[level.worldType];
  const count = Math.max(1, Math.round(particles.count * density));
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions.set(
      [
        (Math.random() - 0.5) * BOX_SIZE,
        (Math.random() - 0.5) * BOX_HEIGHT,
        (Math.random() - 0.5) * BOX_SIZE,
      ],
      i * 3,
    );
  }
  const drift = Float32Array.from(
    { length: count },
    () => (Math.random() * 2 - 1) * particles.drift,
  );

  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', attribute);
  const dot = new THREE.DataTexture(softDotPixels(DOT_PIXELS), DOT_PIXELS, DOT_PIXELS);
  dot.needsUpdate = true;
  const material = new THREE.PointsMaterial({
    map: dot,
    color: new THREE.Color(particles.color),
    size: particles.size,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = RENDER_ORDER;
  points.visible = false;
  scene.add(points);

  return {
    update({ state, lander, onPlanet, seconds, terrainFade }) {
      points.visible = onPlanet && terrainFade > 0;
      if (!points.visible) return;
      material.opacity = ambienceOpacity(terrainFade, particles.opacity);

      const moving = reducedMotion ? 0 : seconds;
      const windX = state.wind.x * particles.windFollow;
      const windZ = state.wind.z * particles.windFollow;
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        const sideways = drift[i]!;
        positions[j] = wrapAround(positions[j]! + (windX + sideways) * moving, lander.x, BOX_SIZE);
        positions[j + 1] = wrapAround(
          positions[j + 1]! - particles.fall * moving,
          lander.y,
          BOX_HEIGHT,
        );
        positions[j + 2] = wrapAround(
          positions[j + 2]! + (windZ - sideways) * moving,
          lander.z,
          BOX_SIZE,
        );
      }
      attribute.needsUpdate = true;
    },
  };
}
