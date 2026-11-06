// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BAY_CAMERA,
  bayDistance,
  distanceToFly,
  launchCamera,
  orbitCamera,
  orbitLanderPose,
} from '../launch-view';

const SPEED = 40;
const SECONDS = 2.2;

describe('T-RENDER: the bay during the exit', () => {
  it('does not move before the exit', () => {
    expect(bayDistance(0, SPEED, SECONDS)).toBe(0);
  });

  it('ends at the speed of the orbit, so that control starts with no jump', () => {
    const near = 0.999;
    const speed =
      (bayDistance(1, SPEED, SECONDS) - bayDistance(near, SPEED, SECONDS)) / ((1 - near) * SECONDS);
    expect(speed).toBeCloseTo(SPEED, 0);
  });

  it('keeps the obstacles back by what is left to fly, and none at the end', () => {
    expect(distanceToFly(0, SPEED, SECONDS)).toBe(bayDistance(1, SPEED, SECONDS));
    expect(distanceToFly(1, SPEED, SECONDS)).toBe(0);
  });
});

describe('T-RENDER: the launch camera', () => {
  it('starts at the view of the bay', () => {
    expect(launchCamera(0)).toEqual(BAY_CAMERA);
  });

  it('ends exactly at the orbit camera, so that the cut does not show', () => {
    expect(launchCamera(1)).toEqual(orbitCamera(0, 0));
  });

  it('follows the lander in orbit', () => {
    expect(orbitCamera(5, -2)).toMatchObject({ x: 5, lookX: 5 });
    expect(orbitCamera(5, -2).y).toBe(orbitCamera(0, 0).y - 2);
  });
});

describe('T-RENDER: the lander lying down in orbit', () => {
  const HEIGHT = 0.9;
  const world = (pose: ReturnType<typeof orbitLanderPose>, point: THREE.Vector3) =>
    point
      .clone()
      .applyEuler(new THREE.Euler(pose.pitch, 0, pose.roll, pose.order))
      .add(new THREE.Vector3(pose.x, pose.y, pose.z));

  it('points its top forward and its engine at the camera', () => {
    const pose = orbitLanderPose(0, 0, 0, 0, 0, HEIGHT);
    const up = new THREE.Vector3(0, 1, 0).applyEuler(
      new THREE.Euler(pose.pitch, 0, pose.roll, pose.order),
    );
    expect(up.z).toBeCloseTo(-1, 10);
    expect(up.y).toBeCloseTo(0, 10);
  });

  it('turns the ladder side up', () => {
    const pose = orbitLanderPose(0, 0, 0, 0, 0, HEIGHT);
    const ladder = new THREE.Vector3(0, 0, 1).applyEuler(
      new THREE.Euler(pose.pitch, 0, pose.roll, pose.order),
    );
    expect(ladder.y).toBeCloseTo(1, 10);
  });

  it.each([
    [0, 0],
    [20, 0],
    [0, -15],
    [-30, 25],
  ])('keeps its center on the collision sphere at velocity %i, %i', (vx, vy) => {
    const pose = orbitLanderPose(4, -3, 0, vx, vy, HEIGHT);
    const center = world(pose, new THREE.Vector3(0, HEIGHT, 0));
    expect(center.x).toBeCloseTo(4, 10);
    expect(center.y).toBeCloseTo(-3 + HEIGHT, 10);
    expect(center.z).toBeCloseTo(0, 10);
  });

  it('banks toward where it moves and raises its nose when climbing', () => {
    const still = orbitLanderPose(0, 0, 0, 0, 0, HEIGHT);
    expect(orbitLanderPose(0, 0, 0, 20, 0, HEIGHT).roll).toBeLessThan(still.roll);
    expect(orbitLanderPose(0, 0, 0, 0, 20, HEIGHT).pitch).toBeGreaterThan(still.pitch);
  });
});
