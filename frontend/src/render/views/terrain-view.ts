import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import type { Crater } from '../../core/terrain/terrain';
import { groundY, seaHeight } from '../../core/terrain/terrain';
import { hexToLinear } from '../calc/color-ramp';
import {
  buildPatch,
  edgeAlpha,
  needsRecenter,
  updatePatchRegion,
  type PatchArrays,
  type VertexRange,
} from '../calc/patch';
import type { PatchRequest } from '../patch-worker';
import { RENDER_ORDER, type View } from '../frame';

const PATCH_SIZE = 400;
const DEFAULT_PATCH_RESOLUTION = 180;
// Rebuilt once the lander is 60 m off center, so its opaque disc never ends near the lander.
const RECENTER_MARGIN = 140;
const SHOW_BELOW_ALTITUDE = 320;
const FADE_SECONDS = 2;
const WATER_SEGMENTS = 40;
const WATER_OPACITY = 0.6;

interface PatchReply {
  id: number;
  centerX: number;
  centerZ: number;
  patch: PatchArrays;
}

export interface TerrainView extends View {
  group: THREE.Group;
  readonly fade: number;
  dispose(): void;
}

export function createTerrainView(
  level: LevelConfig,
  patchResolution = DEFAULT_PATCH_RESOLUTION,
): TerrainView {
  const palette = level.palette.map(hexToLinear);
  const group = new THREE.Group();
  const vertexCount = (patchResolution + 1) ** 2;

  const arrays: PatchArrays = {
    positions: new Float32Array(vertexCount * 3),
    normals: new Float32Array(vertexCount * 3),
    colors: new Float32Array(vertexCount * 4),
  };
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(arrays.positions, 3);
  const normalAttribute = new THREE.BufferAttribute(arrays.normals, 3);
  const colorAttribute = new THREE.BufferAttribute(arrays.colors, 4);
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('normal', normalAttribute);
  geometry.setAttribute('color', colorAttribute);
  geometry.setIndex(new THREE.PlaneGeometry(1, 1, patchResolution, patchResolution).index);

  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    transparent: true,
    opacity: 0,
  });
  const terrain = new THREE.Mesh(geometry, terrainMaterial);
  terrain.frustumCulled = false;
  // Visible from the start, at opacity 0, so that the renderer compiles its material before the
  // mission rather than at 320 m (spec 10.1).
  terrain.renderOrder = RENDER_ORDER.terrain;
  group.add(terrain);

  // The water plane uses the same edge fade as the terrain.
  const waterGeometry = new THREE.PlaneGeometry(
    PATCH_SIZE,
    PATCH_SIZE,
    WATER_SEGMENTS,
    WATER_SEGMENTS,
  ).rotateX(-Math.PI / 2);
  const waterPosition = waterGeometry.getAttribute('position');
  const waterColors = new Float32Array(waterPosition.count * 4);
  for (let i = 0; i < waterPosition.count; i++) {
    const alpha = edgeAlpha(waterPosition.getX(i), waterPosition.getZ(i), PATCH_SIZE);
    waterColors.set([1, 1, 1, alpha], i * 4);
  }
  waterGeometry.setAttribute('color', new THREE.BufferAttribute(waterColors, 4));
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(level.palette[1]),
    vertexColors: true,
    transparent: true,
    opacity: 0,
    roughness: 0.2,
    depthWrite: false,
    ...(level.liquid === 'lava' && {
      emissive: new THREE.Color(level.palette[0]),
      emissiveIntensity: 1,
    }),
  });
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.frustumCulled = false;
  water.renderOrder = RENDER_ORDER.water;
  group.add(water);

  const worker = new Worker(new URL('../patch-worker.ts', import.meta.url), { type: 'module' });

  let centerX = 0;
  let centerZ = 0;
  let requestId = 0;
  let pending: { id: number; craters: readonly Crater[] } | null = null;
  let hasPatch = false;
  let shown = false;
  let fade = 0;
  let lastCraters: readonly Crater[] = [];

  function markAllChanged(): void {
    for (const attribute of [positionAttribute, normalAttribute, colorAttribute]) {
      attribute.clearUpdateRanges();
      attribute.needsUpdate = true;
    }
  }

  function markRange({ firstVertex, vertexCount: count }: VertexRange): void {
    if (count === 0) return;
    for (const attribute of [positionAttribute, normalAttribute, colorAttribute]) {
      attribute.addUpdateRange(firstVertex * attribute.itemSize, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  function placeWater(): void {
    water.position.set(centerX, seaHeight(level), centerZ);
  }

  function refreshCrater(craters: readonly Crater[], crater: Crater): void {
    markRange(
      updatePatchRegion(
        arrays,
        level,
        craters,
        centerX,
        centerZ,
        PATCH_SIZE,
        patchResolution,
        palette,
        crater.x,
        crater.z,
        crater.r,
      ),
    );
  }

  function applyPatch(patch: PatchArrays, x: number, z: number, latest: readonly Crater[]): void {
    arrays.positions.set(patch.positions);
    arrays.normals.set(patch.normals);
    arrays.colors.set(patch.colors);
    centerX = x;
    centerZ = z;
    hasPatch = true;
    markAllChanged();
    placeWater();
    for (const crater of latest) refreshCrater(latest, crater);
  }

  function request(x: number, z: number, craters: readonly Crater[]): void {
    requestId += 1;
    pending = { id: requestId, craters };
    const message: PatchRequest = {
      id: requestId,
      kind: 'patch',
      level,
      craters: [...craters],
      centerX: x,
      centerZ: z,
      size: PATCH_SIZE,
      resolution: patchResolution,
    };
    worker.postMessage(message);
  }

  let latestCraters: readonly Crater[] = [];
  worker.onmessage = ({ data }: MessageEvent<PatchReply>) => {
    if (data.id !== pending?.id) return;
    pending = null;
    applyPatch(data.patch, data.centerX, data.centerZ, latestCraters);
  };

  // The first patch is ready before the player reaches it.
  request(0, 0, []);

  return {
    group,
    get fade() {
      return fade;
    },
    update({ state, lander, onPlanet, seconds }) {
      latestCraters = state.craters;
      terrain.visible = shown;
      water.visible = shown && level.liquid !== 'none';
      if (!onPlanet) return;

      const altitude = lander.y - groundY(level, state.craters, lander.x, lander.z);
      if (!shown && altitude < SHOW_BELOW_ALTITUDE) {
        if (!hasPatch) {
          // The worker is late, which should not happen: draw something rather than nothing.
          pending = null;
          const patch = buildPatch(
            level,
            state.craters,
            Math.round(lander.x),
            Math.round(lander.z),
            PATCH_SIZE,
            patchResolution,
            palette,
          );
          applyPatch(patch, Math.round(lander.x), Math.round(lander.z), []);
        }
        shown = true;
        terrain.visible = true;
        water.visible = level.liquid !== 'none';
        placeWater();
      }
      if (!shown) return;

      if (fade < 1) {
        fade = Math.min(1, fade + seconds / FADE_SECONDS);
        terrainMaterial.opacity = fade;
        waterMaterial.opacity = WATER_OPACITY * fade;
      }

      if (state.craters !== lastCraters) {
        // A step digs at most one crater, always the one under the lander.
        const dug = state.craters.find(
          (crater, i) => crater !== lastCraters[i] && crater.depth !== lastCraters[i]?.depth,
        );
        if (dug) refreshCrater(state.craters, dug);
        lastCraters = state.craters;
      }

      if (
        !pending &&
        needsRecenter(lander.x, lander.z, centerX, centerZ, PATCH_SIZE, RECENTER_MARGIN)
      ) {
        request(Math.round(lander.x), Math.round(lander.z), state.craters);
      }
    },
    reset() {
      shown = false;
      fade = 0;
      lastCraters = [];
      latestCraters = [];
      terrain.visible = false;
      water.visible = false;
      terrainMaterial.opacity = 0;
      waterMaterial.opacity = 0;
      hasPatch = false;
      request(0, 0, []);
    },
    dispose() {
      worker.terminate();
    },
  };
}
