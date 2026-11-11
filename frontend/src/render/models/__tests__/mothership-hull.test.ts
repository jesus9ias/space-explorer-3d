// @vitest-environment node
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CINEMATIC_SCALE, createMothershipModel } from '../mothership';

describe('T-CINEMA: the bay inside the hull', () => {
  it('has its door flush with the hull, and no signal on the outside', () => {
    const ship = createMothershipModel();
    ship.group.updateMatrixWorld(true);
    const radius = ship.hullRadiusAt(0);
    expect(-ship.doorX).toBeLessThanOrEqual(radius + 1);
    expect(-ship.doorX).toBeGreaterThan(radius * 0.9);
    for (const { mesh } of ship.signalLights) {
      const at = mesh.getWorldPosition(new THREE.Vector3());
      expect(at.x).toBeGreaterThan(ship.doorX);
    }
  });

  it('draws the bay and the lander at the same larger scale', () => {
    const ship = createMothershipModel();
    ship.group.updateMatrixWorld(true);
    expect(CINEMATIC_SCALE).toBeGreaterThan(1);
    expect(ship.bay.group.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(CINEMATIC_SCALE);
  });

  it('has no closed hangar sticking out of the other side', () => {
    const ship = createMothershipModel();
    const box = new THREE.Box3().setFromObject(ship.group);
    expect(box.max.x).toBeLessThanOrEqual(ship.hullRadiusAt(0) + 3);
  });
});

describe('T-CINEMA: the lights around the door', () => {
  it('come on in sequence to guide the lander in', () => {
    const ship = createMothershipModel();
    expect(ship.frameLights.length).toBeGreaterThanOrEqual(8);
    ship.setGuideLights(0);
    expect(ship.frameLights.every((light) => !light.visible)).toBe(true);
    ship.setGuideLights(0.5);
    const on = ship.frameLights.filter((light) => light.visible).length;
    expect(on).toBeGreaterThan(0);
    expect(on).toBeLessThan(ship.frameLights.length);
    expect(ship.frameLights.slice(0, on).every((light) => light.visible)).toBe(true);
    ship.setGuideLights(1);
    expect(ship.frameLights.every((light) => light.visible)).toBe(true);
  });

  it('sit on the frame of the door, outside the hull', () => {
    const ship = createMothershipModel();
    ship.group.updateMatrixWorld(true);
    for (const light of ship.frameLights) {
      const at = light.getWorldPosition(new THREE.Vector3());
      expect(at.x).toBeLessThan(ship.doorX + 1);
    }
  });
});
