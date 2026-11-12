import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LevelConfig } from '../../content/types';
import { planetHeight, seaHeight } from '../../core/terrain/terrain';
import { hexToLinear, rampColor } from '../calc/color-ramp';
import { RENDER_ORDER } from '../frame';

export const PLANET_DETAIL = 100;
const ATMOSPHERE_SCALE = 1.08;

export interface PlanetModel {
  group: THREE.Group;
  atmosphereMaterial: THREE.ShaderMaterial;
  /** The icosphere, hidden near the ground while the ocean and the cap stay (spec 9.3). */
  surface: THREE.Mesh;
  atmosphere: THREE.Mesh;
}

function createSurface(level: LevelConfig, detail: number): THREE.Mesh {
  // Shared vertices, so that normals and colors blend across faces (spec 9.2).
  const sphere = new THREE.IcosahedronGeometry(1, detail);
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const geometry = mergeVertices(sphere, 1e-4);
  sphere.dispose();

  const palette = level.palette.map(hexToLinear);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize();
    const height = planetHeight(level, [point.x, point.y, point.z]);
    point.multiplyScalar(level.radius + height * level.amp);
    position.setXYZ(i, point.x, point.y, point.z);
    colors.set(rampColor(height, level.seaLevel, palette), i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
}

function createAtmosphere(
  level: LevelConfig,
): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(level.atmosphere) },
      opacity: { value: 1 },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vView;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - worldPosition.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float opacity;
      varying vec3 vNormalWorld;
      varying vec3 vView;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        float rim = pow(1.0 - abs(dot(vNormalWorld, vView)), 3.0);
        gl_FragColor = vec4(color * rim * 1.6 * opacity, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  return new THREE.Mesh(
    new THREE.SphereGeometry(level.radius * ATMOSPHERE_SCALE, 64, 48),
    material,
  );
}

/** The planet seen from afar, turned so that the landing point is at the top. */
export function createPlanetModel(level: LevelConfig, detail = PLANET_DETAIL): PlanetModel {
  const group = new THREE.Group();
  const surface = createSurface(level, detail);
  group.add(surface);

  if (level.liquid !== 'none') {
    // Drawn before the patch without writing depth, so its lake beds still draw (spec 9.3).
    const ocean = new THREE.Mesh(
      new THREE.SphereGeometry(level.radius + seaHeight(level), 160, 120),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(level.palette[1]),
        transparent: true,
        opacity: 0.8,
        roughness: 0.3,
        depthWrite: false,
        ...(level.liquid === 'lava' && {
          emissive: new THREE.Color(level.palette[0]),
          emissiveIntensity: 1,
        }),
      }),
    );
    ocean.renderOrder = RENDER_ORDER.ocean;
    group.add(ocean);
  }

  const atmosphere = createAtmosphere(level);
  group.add(atmosphere);

  const base = new THREE.Vector3(...level.landingDir).normalize();
  group.quaternion.setFromUnitVectors(base, new THREE.Vector3(0, 1, 0));
  return { group, atmosphereMaterial: atmosphere.material, surface, atmosphere };
}
