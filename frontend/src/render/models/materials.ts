import * as THREE from 'three';

/** Flat shading suits hard surfaces, not planets (spec 9.1). */
export function flatMaterial(
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });
}

export interface GlowPoint {
  position: readonly [number, number, number];
  color: THREE.ColorRepresentation;
  /** Its width in world units. */
  size: number;
}

/** The projection of a point's world size to pixels, as if the picture were 600 px tall. */
const GLOW_PROJECTION = 580;

const GLOW_VERTEX = `
  attribute float size;
  attribute vec3 tint;
  uniform float projection;
  varying vec3 vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * projection / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
    vTint = tint;
  }`;

const GLOW_FRAGMENT = `
  varying vec3 vTint;
  void main() {
    float away = length(gl_PointCoord - 0.5) * 2.0;
    float level = pow(max(0.0, 1.0 - away), 2.0);
    gl_FragColor = vec4(vTint, level);
  }`;

/** Soft halos of light that shrink with distance, drawn over whatever is behind them. */
export function createGlowPoints(points: readonly GlowPoint[]): THREE.Points {
  const positions = new Float32Array(points.length * 3);
  const tints = new Float32Array(points.length * 3);
  const sizes = new Float32Array(points.length);
  const color = new THREE.Color();
  points.forEach((point, i) => {
    positions.set(point.position, i * 3);
    color.set(point.color);
    tints.set([color.r, color.g, color.b], i * 3);
    sizes[i] = point.size;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const glow = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { projection: { value: GLOW_PROJECTION } },
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.frustumCulled = false;
  return glow;
}
