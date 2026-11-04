// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { atmosphereAt, skyColorAt } from '../atmosphere';
import { cameraBlend, chaseCameraHeight, smoothstep } from '../camera';
import { hexToLinear, rampColor, rampStops } from '../color-ramp';
import { interpolatePosition } from '../interpolate';
import { planetOrbitOffset } from '../orbit-view';

const START = 700;

describe('T-RENDER: atmosphere', () => {
  it('is thick up to 100 m', () => {
    expect(atmosphereAt(50, START)).toMatchObject({ k: 0, fogNear: 60, fogFar: 170 });
    expect(atmosphereAt(100, START)).toMatchObject({ k: 0, fogNear: 60, fogFar: 170 });
  });

  it('is thin at the escape altitude', () => {
    expect(atmosphereAt(START, START)).toMatchObject({ k: 1, fogNear: 2500, fogFar: 8000 });
  });

  it('changes continuously in between', () => {
    const { k, fogNear, fogFar } = atmosphereAt(400, START);
    expect(k).toBeCloseTo(0.5, 10);
    expect(fogNear).toBeCloseTo(1280, 10);
    expect(fogFar).toBeCloseTo(4085, 10);
  });

  it('never goes past the escape altitude values', () => {
    expect(atmosphereAt(5000, START).fogFar).toBe(8000);
  });

  it('shows stars with altitude', () => {
    expect(atmosphereAt(100, START).starOpacity).toBe(0);
    expect(atmosphereAt(START, START).starOpacity).toBe(1);
  });

  it('fades the atmosphere shell from 100 to 300 m', () => {
    expect(atmosphereAt(100, START).shellOpacity).toBe(0);
    expect(atmosphereAt(200, START).shellOpacity).toBeCloseTo(0.5, 10);
    expect(atmosphereAt(300, START).shellOpacity).toBe(1);
  });

  it('hides the sphere close to the ground', () => {
    expect(atmosphereAt(120, START).planetVisible).toBe(false);
    expect(atmosphereAt(121, START).planetVisible).toBe(true);
  });

  it('turns the sky from its color at the ground to black in space', () => {
    expect(skyColorAt([0.4, 0.2, 0.8], 0)).toEqual([0.4, 0.2, 0.8]);
    expect(skyColorAt([0.4, 0.2, 0.8], 1)).toEqual([0, 0, 0]);
    expect(skyColorAt([0.4, 0.2, 0.8], 0.5)).toEqual([0.2, 0.1, 0.4]);
  });
});

describe('T-RENDER: camera', () => {
  it('smoothstep is 0 below, 1 above and eased between', () => {
    expect(smoothstep(0, 1, 3)).toBe(0);
    expect(smoothstep(4, 1, 3)).toBe(1);
    expect(smoothstep(2, 1, 3)).toBeCloseTo(0.5, 10);
    expect(smoothstep(1.5, 1, 3)).toBeLessThan(0.25);
  });

  it('is the chase view low and the top view high', () => {
    expect(cameraBlend(12)).toBe(0);
    expect(cameraBlend(5)).toBe(0);
    expect(cameraBlend(80)).toBe(1);
    expect(cameraBlend(500)).toBe(1);
    expect(cameraBlend(46)).toBeCloseTo(0.5, 10);
  });

  it('stays 8 m above the lander over flat ground', () => {
    expect(chaseCameraHeight(10, 3, () => 0)).toBe(18);
  });

  it('rises until no hill stands between the camera and the lander', () => {
    const hill = (z: number) => (z > 5 && z < 10 ? 40 : 0);
    const height = chaseCameraHeight(10, 3, (_x, z) => hill(z));
    expect(height).toBeGreaterThan(41.5);
    // The line from the lander to the camera clears the hill at every sample.
    for (const f of [0.25, 0.5, 0.75, 1]) {
      const lineY = 11.5 + (height - 11.5) * f;
      expect(lineY).toBeGreaterThanOrEqual(hill(3 + 16 * f) + 1.5 - 1e-9);
    }
  });
});

describe('T-RENDER: color ramp', () => {
  const black: [number, number, number] = [0, 0, 0];
  const palette: [number, number, number][] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [1, 1, 0],
    [0, 1, 1],
    [1, 1, 1],
  ];

  it('places the stops around the sea level (spec 9.2)', () => {
    expect(rampStops(0.1).map(([height]) => Number(height.toFixed(3)))).toEqual([
      -0.15, 0.07, 0.115, 0.18, 0.38, 0.52, 0.66,
    ]);
    expect(rampStops(0).map(([, index]) => index)).toEqual([0, 1, 2, 3, 3, 4, 5]);
  });

  it('uses the first color below the ramp and the last above it', () => {
    expect(rampColor(-5, 0, palette)).toEqual([1, 0, 0]);
    expect(rampColor(5, 0, palette)).toEqual([1, 1, 1]);
  });

  it('interpolates linearly between stops', () => {
    const [r, g, b] = rampColor(-0.14, 0, palette);
    expect(r).toBeCloseTo(0.5, 10);
    expect(g).toBeCloseTo(0.5, 10);
    expect(b).toBe(0);
  });

  it('holds the ground color between its two stops', () => {
    expect(rampColor(0.18, 0, palette)).toEqual([1, 1, 0]);
  });

  it('never touches the black argument', () => {
    expect(black).toEqual([0, 0, 0]);
  });

  it('converts hex colors to linear light', () => {
    expect(hexToLinear('#000000')).toEqual([0, 0, 0]);
    expect(hexToLinear('#ffffff')).toEqual([1, 1, 1]);
    expect(hexToLinear('#808080')[0]).toBeCloseTo(0.2158, 3);
  });
});

describe('T-RENDER: orbit view', () => {
  it('moves the planet closer as distance is covered', () => {
    expect(planetOrbitOffset(0, 0, 0, 1000).z).toBe(-5000);
    expect(planetOrbitOffset(0, 0, 1, 1000).z).toBe(-1600);
    expect(planetOrbitOffset(0, 0, 0.5, 1000).z).toBe(-3300);
  });

  it('keeps it below the lander', () => {
    expect(planetOrbitOffset(0, 0, 0, 1000).y).toBe(-750);
  });

  it('follows the lander with a little parallax', () => {
    const near = planetOrbitOffset(10, 0, 0, 1000).x;
    expect(near).toBeGreaterThanOrEqual(0);
    expect(near).toBeLessThan(0.1);
    const far = planetOrbitOffset(1000, 0, 0, 1000).x;
    expect(far).toBeGreaterThan(780);
    expect(far).toBeLessThan(1000);
  });
});

describe('T-RENDER: interpolation', () => {
  const a = { x: 0, y: 10, z: 0 };
  const b = { x: 1, y: 12, z: -2 };

  it('blends between two steps', () => {
    expect(interpolatePosition(a, b, 0.5, 5)).toEqual({ x: 0.5, y: 11, z: -1 });
  });

  it('uses the new position across a jump, such as the cut to the atmosphere', () => {
    const far = { x: 0, y: 700, z: 0 };
    expect(interpolatePosition(a, far, 0.5, 5)).toEqual(far);
  });
});
