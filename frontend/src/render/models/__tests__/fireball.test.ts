import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFireball } from '../markers';

const blendings = (reducedFlash: boolean) => {
  const seen = new Set<number>();
  createFireball(reducedFlash).group.traverse((object) => {
    if (object instanceof THREE.Mesh) seen.add((object.material as THREE.Material).blending);
  });
  return seen;
};

describe('T-RND: fireball', () => {
  it('adds light normally', () => {
    expect(blendings(false)).toEqual(new Set([THREE.AdditiveBlending]));
  });

  it('adds no light with reduced flash', () => {
    expect(blendings(true)).toEqual(new Set([THREE.NormalBlending]));
  });
});
