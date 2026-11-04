import * as THREE from 'three';
import { MINERALS } from '../content/minerals';
import type { MineralKind } from '../content/types';
import { createMineralModel } from './models/minerals';

const SIZE = 160;

let cached: Partial<Record<MineralKind, string>> | null = null;

/** Draws each mineral kind once, as a picture for the Storage screen. */
export function renderMineralPreviews(): Partial<Record<MineralKind, string>> {
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(SIZE, SIZE, false);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(2, 3, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(2, 1.5, 5);
  camera.lookAt(0, 0, 0);

  const previews: Partial<Record<MineralKind, string>> = {};
  for (const { kind } of MINERALS) {
    const { group } = createMineralModel(kind);
    scene.add(group);
    renderer.render(scene, camera);
    previews[kind] = canvas.toDataURL('image/png');
    scene.remove(group);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  cached = previews;
  return previews;
}
