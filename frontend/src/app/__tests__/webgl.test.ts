import { describe, expect, it } from 'vitest';
import { hasWebGL2 } from '../webgl';

const canvasReturning = (context: unknown) => () =>
  ({ getContext: () => context }) as unknown as HTMLCanvasElement;

describe('hasWebGL2', () => {
  it('is true when the browser gives a WebGL2 context', () => {
    expect(hasWebGL2(canvasReturning({}))).toBe(true);
  });

  it('is false when the browser gives no context', () => {
    expect(hasWebGL2(canvasReturning(null))).toBe(false);
  });

  it('asks for a webgl2 context', () => {
    const requested: string[] = [];
    const createCanvas = () =>
      ({
        getContext: (type: string) => {
          requested.push(type);
          return null;
        },
      }) as unknown as HTMLCanvasElement;
    hasWebGL2(createCanvas);
    expect(requested).toEqual(['webgl2']);
  });

  it('is false when asking for the context throws', () => {
    const createCanvas = () =>
      ({
        getContext: () => {
          throw new Error('blocked');
        },
      }) as unknown as HTMLCanvasElement;
    expect(hasWebGL2(createCanvas)).toBe(false);
  });
});
