import type { LevelConfig } from '../content/types';
import type { Crater } from '../core/terrain/terrain';
import { buildCap } from './calc/cap';
import { hexToLinear, type Rgb } from './calc/color-ramp';
import { buildPatch } from './calc/patch';

export interface PatchRequest {
  id: number;
  /** The flat patch under the lander, or the detail cap on the sphere (spec 9.2). */
  kind: 'patch' | 'cap';
  level: LevelConfig;
  craters: Crater[];
  centerX: number;
  centerZ: number;
  size: number;
  resolution: number;
}

export interface PatchReply {
  id: number;
  centerX: number;
  centerZ: number;
  patch: { positions: Float32Array; normals: Float32Array; colors: Float32Array };
}

// Regenerating the patch stalled the POC for about 95 ms, so it happens here (spec 10.1).
let cachedLevel: LevelConfig | null = null;
let palette: Rgb[] = [];

const worker = self as unknown as Worker;

worker.onmessage = ({ data }: MessageEvent<PatchRequest>) => {
  if (cachedLevel?.seed !== data.level.seed || cachedLevel.slug !== data.level.slug) {
    cachedLevel = data.level; // Reusing the object also reuses its noise tables.
    palette = cachedLevel.palette.map(hexToLinear);
  }
  const build = data.kind === 'cap' ? buildCap : buildPatch;
  const patch = build(
    cachedLevel,
    data.craters,
    data.centerX,
    data.centerZ,
    data.size,
    data.resolution,
    palette,
  );
  const reply: PatchReply = { id: data.id, centerX: data.centerX, centerZ: data.centerZ, patch };
  worker.postMessage(reply, [patch.positions.buffer, patch.normals.buffer, patch.colors.buffer]);
};
