// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { chaseCameraHeight, CHASE_BACK } from '../camera';

describe('T-RENDER: camera over a crater', () => {
  // A lander 9 m down in a crater of radius 6, at the deepest a full laser can dig.
  const DEPTH = 9;
  const RADIUS = 6;
  const groundAt = (_x: number, z: number) => {
    const k = (z * z) / (RADIUS * RADIUS);
    return k < 1 ? -DEPTH * (1 - k) : 0;
  };

  it('sees over the rim, wherever the rim falls between the lander and the camera', () => {
    const landerY = -DEPTH;
    const height = chaseCameraHeight(landerY, 0, groundAt);
    const start = landerY + 1.5;
    for (let distance = 0.5; distance <= CHASE_BACK; distance += 0.5) {
      const lineY = start + (height - start) * (distance / CHASE_BACK);
      expect(lineY, `at ${distance} m`).toBeGreaterThan(groundAt(0, distance));
    }
  });
});
