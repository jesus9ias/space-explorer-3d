// @vitest-environment node
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMothershipModel } from '../mothership';
import { createWormholeModel } from '../wormhole';

describe('T-CINEMA: the outside of the mothership', () => {
  it('holds the bay of the missions, with its two doors', () => {
    const ship = createMothershipModel();
    expect(ship.doors).toHaveLength(2);
    expect(ship.signalLights).toHaveLength(3);
  });

  it('has the door on its -X side, and the nose toward +Z', () => {
    const ship = createMothershipModel();
    const box = new THREE.Box3().setFromObject(ship.group);
    expect(ship.doorX).toBeLessThan(0);
    expect(ship.doorX).toBeGreaterThanOrEqual(box.min.x);
    expect(box.max.z).toBeGreaterThan(-box.min.z * 0.5);
    expect(ship.cradleX).toBeGreaterThan(ship.doorX);
  });
});

describe('T-CINEMA: the wormhole', () => {
  it('cannot be seen until it opens', () => {
    const hole = createWormholeModel();
    hole.setOpen(0);
    expect(hole.group.visible).toBe(false);
    hole.setOpen(0.5);
    expect(hole.group.visible).toBe(true);
    expect(hole.group.scale.x).toBeLessThan(1);
    hole.setOpen(1);
    expect(hole.group.scale.x).toBe(1);
  });
});
