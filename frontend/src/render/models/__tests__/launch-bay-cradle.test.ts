// @vitest-environment node
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createLanderModel } from '../lander';
import { createLaunchBayModel } from '../launch-bay';

const landerSize = () => {
  const lander = createLanderModel();
  lander.flame.visible = false;
  lander.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(lander.group);
  return box.getSize(new THREE.Vector3());
};

function tipAt(root: THREE.Object3D, tip: THREE.Object3D): THREE.Vector3 {
  root.updateMatrixWorld(true);
  return tip.getWorldPosition(new THREE.Vector3());
}

describe('T-RENDER: the bay around the lander', () => {
  it('has a door about five landers wide, with room above and below', () => {
    const bay = createLaunchBayModel();
    const size = landerSize();
    const width = Math.max(size.x, size.z);
    expect(bay.opening.width).toBeGreaterThanOrEqual(width * 4);
    expect(bay.opening.width).toBeLessThanOrEqual(width * 6);
    expect(bay.opening.height).toBeGreaterThanOrEqual(width * 2);
    expect(bay.opening.height).toBeLessThan(bay.opening.width);
  });

  it('holds the lander with arms on both sides, which open away from it', () => {
    const bay = createLaunchBayModel();
    expect(bay.arms.length).toBeGreaterThanOrEqual(2);
    const sides = new Set(bay.arms.map(({ tip }) => Math.sign(tipAt(bay.group, tip).x)));
    expect(sides).toEqual(new Set([-1, 1]));

    const closed = bay.arms.map(({ tip }) => tipAt(bay.group, tip));
    bay.setRelease(1);
    bay.arms.forEach(({ tip }, i) => {
      const open = tipAt(bay.group, tip);
      expect(Math.abs(open.x)).toBeGreaterThan(Math.abs(closed[i]!.x) + 0.3);
      expect(open.y).toBeLessThan(closed[i]!.y);
    });
  });

  it('reaches the lander with a gangway that draws back into the wall', () => {
    const bay = createLaunchBayModel();
    const size = landerSize();
    bay.setGangway(1);
    bay.group.updateMatrixWorld(true);
    const out = new THREE.Box3().setFromObject(bay.gangway);
    expect(out.max.x).toBeGreaterThan(-size.x / 2);
    expect(out.max.x).toBeLessThan(0);
    bay.setGangway(0);
    bay.group.updateMatrixWorld(true);
    const back = new THREE.Box3().setFromObject(bay.gangway);
    expect(back.max.x).toBeLessThan(out.min.x + 0.5);
  });
});
