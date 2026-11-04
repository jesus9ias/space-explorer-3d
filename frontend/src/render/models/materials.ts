import * as THREE from 'three';

/** Flat shading suits hard surfaces, not planets (spec 9.1). */
export function flatMaterial(
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });
}
