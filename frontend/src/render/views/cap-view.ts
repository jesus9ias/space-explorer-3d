import * as THREE from 'three';
import type { LevelConfig } from '../../content/types';
import type { Crater } from '../../core/terrain/terrain';
import { CAP } from '../calc/cap';
import { needsRecenter } from '../calc/patch';
import { RENDER_ORDER, type View } from '../frame';
import type { PatchReply, PatchRequest } from '../patch-worker';

export interface CapView extends View {
  dispose(): void;
}

/**
 * The detail cap: the terrain around the lander on the sphere, between the patch and the
 * icosphere (spec 9.2). It fades out around the lander in its shader, so the disc follows the
 * lander without jumps (spec 9.3).
 */
export function createCapView(level: LevelConfig, planet: THREE.Group): CapView {
  const vertexCount = (CAP.resolution + 1) ** 2;
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const normalAttribute = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const colorAttribute = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('normal', normalAttribute);
  geometry.setAttribute('color', colorAttribute);
  geometry.setIndex(new THREE.PlaneGeometry(1, 1, CAP.resolution, CAP.resolution).index);

  const focus = { value: new THREE.Vector2() };
  const disc = { value: new THREE.Vector2(CAP.opaqueRadius, CAP.fadeRadius) };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    transparent: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFocus = focus;
    shader.uniforms.uDisc = disc;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec2 uFocus;\nvarying float vFocusDistance;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
          'vFocusDistance = distance((modelMatrix * vec4(transformed, 1.0)).xz, uFocus);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec2 uDisc;\nvarying float vFocusDistance;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' +
          'diffuseColor.a *= 1.0 - smoothstep(uDisc.x, uDisc.y, vFocusDistance);',
      );
  };
  material.customProgramCacheKey = () => 'cap-disc';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  // Visible from the start, so that the renderer compiles its material before the mission.
  mesh.renderOrder = RENDER_ORDER.cap;
  planet.add(mesh);

  const worker = new Worker(new URL('../patch-worker.ts', import.meta.url), { type: 'module' });
  let centerX = 0;
  let centerZ = 0;
  let requestId = 0;
  let pending = false;

  // Craters are dug under the lander, inside the patch's opaque disc, so the cap only takes
  // the craters it finds when it is rebuilt.
  function request(x: number, z: number, craters: readonly Crater[]): void {
    requestId += 1;
    pending = true;
    const message: PatchRequest = {
      id: requestId,
      kind: 'cap',
      level,
      craters: [...craters],
      centerX: x,
      centerZ: z,
      size: CAP.size,
      resolution: CAP.resolution,
    };
    worker.postMessage(message);
  }

  let hasCap = false;
  worker.onmessage = ({ data }: MessageEvent<PatchReply>) => {
    if (data.id !== requestId) return;
    pending = false;
    centerX = data.centerX;
    centerZ = data.centerZ;
    for (const [attribute, array] of [
      [positionAttribute, data.patch.positions],
      [normalAttribute, data.patch.normals],
      [colorAttribute, data.patch.colors],
    ] as const) {
      (attribute.array as Float32Array).set(array);
      attribute.needsUpdate = true;
    }
    hasCap = true;
  };

  // The first cap is ready long before the cut to the atmosphere.
  request(0, 0, []);

  return {
    update({ state, lander, onPlanet }) {
      mesh.visible = onPlanet && hasCap;
      if (!onPlanet) return;
      focus.value.set(lander.x, lander.z);
      if (
        !pending &&
        needsRecenter(lander.x, lander.z, centerX, centerZ, CAP.size, CAP.recenterMargin)
      ) {
        request(Math.round(lander.x), Math.round(lander.z), state.craters);
      }
    },
    reset() {
      hasCap = false;
      request(0, 0, []);
    },
    dispose() {
      worker.terminate();
    },
  };
}
