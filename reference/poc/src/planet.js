import * as THREE from 'three';
import { createNoise3D, createNoise2D } from 'simplex-noise';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// palette: deep water, shallow water, sand, grass, rock, snow
export const PRESETS = {
  lush: { name: 'Lush', seed: 11, radius: 1000, gravity: 1.0, wind: 4, seaLevel: 0.0, amp: 50, freq: 1.6,
    palette: [0x0b2f6e, 0x2f7fd8, 0xe3d38a, 0x3f9f45, 0x6e5f50, 0xffffff], atmo: 0x66aaff },
  desert: { name: 'Desert', seed: 22, radius: 900, gravity: 0.5, wind: 9, seaLevel: -0.4, amp: 45, freq: 2.2,
    palette: [0x3a5a50, 0x2aa0a0, 0xf0c27a, 0xd8904a, 0x9a4a28, 0xf7e2c0], atmo: 0xffaa66 },
  icy: { name: 'Icy', seed: 33, radius: 1100, gravity: 1.8, wind: 6, seaLevel: 0.05, amp: 55, freq: 1.3,
    palette: [0x0a2a4a, 0x4a8ab0, 0xcfe0ea, 0xe8f4fb, 0x7a8ea0, 0xffffff], atmo: 0xaaddff },
};

export function pickParams(url) {
  const s = url.get('seed');
  if (s !== null) {
    const seed = parseInt(s, 10) || [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
    const r = mulberry32(seed * 7919 + 1);
    const lerp = (a, b) => a + (b - a) * r();
    const hw = r(), hl = r();
    const hsl = (h, sa, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, sa, l).getHex();
    return {
      name: 'Seed ' + s, seed, radius: lerp(800, 1200), gravity: +lerp(0.4, 2.0).toFixed(2), wind: lerp(2, 10),
      seaLevel: lerp(-0.25, 0.12), amp: lerp(35, 60), freq: lerp(1.0, 2.5),
      palette: [hsl(hw, 0.6, 0.18), hsl(hw, 0.6, 0.42), hsl(hl, 0.45, 0.72), hsl(hl + 0.15, 0.5, 0.4),
        hsl(hl + 0.2, 0.2, 0.33), hsl(hl, 0.1, 0.95)],
      atmo: hsl(hw + 0.05, 0.7, 0.65),
    };
  }
  const name = url.get('planet');
  if (PRESETS[name]) return PRESETS[name];
  const keys = Object.keys(PRESETS);
  return PRESETS[keys[Math.floor(Math.random() * keys.length)]];
}

export function createPlanet(P, CFG) {
  const rand = mulberry32(P.seed);
  const n3 = createNoise3D(rand);
  const n2 = createNoise2D(rand);
  const R = P.radius, amp = P.amp, sea = P.seaLevel, seaY = sea * amp;
  const pal = P.palette.map((h) => new THREE.Color(h));

  function height(d) {
    let f = P.freq, a = 1, s = 0, n = 0;
    for (let o = 0; o < 6; o++) { s += a * n3(d.x * f, d.y * f, d.z * f); n += a; a *= 0.5; f *= 2; }
    return (s / n) * 1.6;
  }
  // Height to color, as a smooth ramp: [height, palette index]
  const ramp = [[sea - 0.25, 0], [sea - 0.03, 1], [sea + 0.015, 2], [sea + 0.08, 3], [sea + 0.28, 3], [sea + 0.42, 4], [sea + 0.56, 5]];
  const tint = new THREE.Color();
  function band(hn) {
    if (hn <= ramp[0][0]) return tint.copy(pal[ramp[0][1]]);
    for (let i = 1; i < ramp.length; i++) {
      if (hn < ramp[i][0]) {
        const t = (hn - ramp[i - 1][0]) / (ramp[i][0] - ramp[i - 1][0]);
        return tint.copy(pal[ramp[i - 1][1]]).lerp(pal[ramp[i][1]], t);
      }
    }
    return tint.copy(pal[5]);
  }

  // ---- Orbital view ----
  const orbit = new THREE.Group();
  // Shared vertices, so normals and colors blend across faces instead of showing each triangle
  const ico = new THREE.IcosahedronGeometry(1, CFG.planetDetail);
  ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
  const geo = mergeVertices(ico, 1e-4);
  ico.dispose();
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const h = height(v);
    v.multiplyScalar(R + h * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
    const c = band(h);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  orbit.add(new THREE.Mesh(geo, groundMat));

  const oceanMat = new THREE.MeshStandardMaterial({ color: pal[1], transparent: true, opacity: 0.8, roughness: 0.3 });
  orbit.add(new THREE.Mesh(new THREE.SphereGeometry(R + seaY, 160, 120), oceanMat));

  const atmoMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(P.atmo) }, opacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal);
      vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 color; uniform float opacity; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(color * f * 1.6 * opacity, 1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  orbit.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, 64, 48), atmoMat));

  // ---- Local frame: base dir maps to +Y, local (x,z) map to tangent directions ----
  const base = new THREE.Vector3(0, 1, 0), U = new THREE.Vector3(), V = new THREE.Vector3();
  const q = new THREE.Quaternion();
  function setBase(d) {
    base.copy(d).normalize();
    q.setFromUnitVectors(base, new THREE.Vector3(0, 1, 0));
    const qi = q.clone().invert();
    U.set(1, 0, 0).applyQuaternion(qi);
    V.set(0, 0, 1).applyQuaternion(qi);
  }
  const tmp = new THREE.Vector3();
  const craters = [];
  function craterDepth(x, z) {
    let d = 0;
    for (const c of craters) {
      const k = ((x - c.x) ** 2 + (z - c.z) ** 2) / (c.r * c.r);
      if (k < 1) d += c.depth * (1 - k);
    }
    return d;
  }
  function groundY(x, z) {
    tmp.copy(base).addScaledVector(U, x / R).addScaledVector(V, z / R).normalize();
    return height(tmp) * amp + n2(x * 0.02, z * 0.02) * 5 + n2(x * 0.08, z * 0.08) * 1.2 - craterDepth(x, z);
  }

  // Picks a landing spot on land with every requested mineral site around it.
  // counts: { type: n }, list the hardest type to place first.
  function findSites(counts) {
    const wanted = Object.entries(counts).flatMap(([type, n]) => Array(n).fill(type));
    const fits = (type, y) => {
      if (type === 'underwater') return y < seaY - 3 && y > seaY - 8;
      return y > seaY + (type === 'buried' ? 6 : 3);
    };
    for (let i = 0; i < 600; i++) {
      setBase(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5));
      if (groundY(0, 0) < seaY + 1) continue;
      const sites = [];
      for (const type of wanted) {
        for (let j = 0; j < 80; j++) {
          const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 70;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (fits(type, groundY(x, z)) && sites.every((s) => Math.hypot(s.x - x, s.z - z) > 35)) {
            sites.push({ type, x, z });
            break;
          }
        }
      }
      if (sites.length === wanted.length) return sites;
    }
    // A planet with no suitable lakes: the underwater minerals go on the surface instead
    if (counts.underwater) {
      const { underwater, surface = 0, ...rest } = counts;
      return findSites({ ...rest, surface: surface + underwater });
    }
    return [{ type: 'surface', x: 60, z: 0 }];
  }

  // ---- Local terrain patch ----
  const S = CFG.patchSize, N = CFG.patchRes;
  const tgeo = new THREE.PlaneGeometry(S, S, N, N);
  tgeo.rotateX(-Math.PI / 2);
  const local = tgeo.attributes.position.array.slice();
  // RGBA vertex colors: alpha fades the patch out toward its edge, so it melts into the sphere below
  const edgeAlpha = (x, z) => 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z), S * 0.33, S * 0.49);
  tgeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tgeo.attributes.position.count * 4), 4));
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true, opacity: 0 });
  const terrain = new THREE.Mesh(tgeo, terrainMat);
  terrain.visible = false;
  terrain.renderOrder = 1;
  const wgeo = new THREE.PlaneGeometry(S, S, 40, 40).rotateX(-Math.PI / 2);
  const wcol = new Float32Array(wgeo.attributes.position.count * 4);
  for (let i = 0; i < wgeo.attributes.position.count; i++) {
    wcol.set([1, 1, 1, edgeAlpha(wgeo.attributes.position.getX(i), wgeo.attributes.position.getZ(i))], i * 4);
  }
  wgeo.setAttribute('color', new THREE.BufferAttribute(wcol, 4));
  const waterMat = new THREE.MeshStandardMaterial({ color: pal[1], vertexColors: true, transparent: true, opacity: 0, roughness: 0.2, depthWrite: false });
  const water = new THREE.Mesh(wgeo, waterMat);
  water.visible = false;
  water.renderOrder = 2;
  const center = { x: 0, z: 0 };
  const tmpN = new THREE.Vector3();

  function setVertex(i) {
    const x = local[i * 3] + center.x, z = local[i * 3 + 2] + center.z, y = groundY(x, z);
    tgeo.attributes.position.setXYZ(i, x, y, z);
    const k = band(y / amp).lerp(pal[4], Math.min(1, craterDepth(x, z) / 1.5));
    tgeo.attributes.color.setXYZW(i, k.r, k.g, k.b, edgeAlpha(local[i * 3], local[i * 3 + 2]));
  }

  function updateTerrain(cx, cz) {
    center.x = cx; center.z = cz;
    for (let i = 0; i < tgeo.attributes.position.count; i++) setVertex(i);
    tgeo.attributes.position.needsUpdate = true; tgeo.attributes.color.needsUpdate = true;
    tgeo.computeVertexNormals();
    tgeo.computeBoundingSphere();
    water.position.set(cx, seaY, cz);
  }

  // Deepens the crater at (x,z), starting a new one if there is none close enough
  function dig(x, z, amount) {
    let c = craters.find((k) => Math.hypot(k.x - x, k.z - z) < 2.5);
    if (!c) { c = { x, z, r: CFG.craterRadius, depth: 0 }; craters.push(c); }
    c.depth += amount;
    const col = (v, o) => Math.round(((v - o + S / 2) / S) * N);
    const clampN = (v) => Math.min(N, Math.max(0, v));
    const izMin = clampN(col(z - c.r, center.z)), izMax = clampN(col(z + c.r, center.z) + 1);
    const ixMin = clampN(col(x - c.r, center.x)), ixMax = clampN(col(x + c.r, center.x) + 1);
    const step = S / N;
    for (let iz = izMin; iz <= izMax; iz++) {
      for (let ix = ixMin; ix <= ixMax; ix++) {
        const i = iz * (N + 1) + ix;
        setVertex(i);
        // Only this area changed, so its normals come straight from the ground slope
        const px = local[i * 3] + center.x, pz = local[i * 3 + 2] + center.z;
        tmpN.set(groundY(px - step, pz) - groundY(px + step, pz), 2 * step, groundY(px, pz - step) - groundY(px, pz + step)).normalize();
        tgeo.attributes.normal.setXYZ(i, tmpN.x, tmpN.y, tmpN.z);
      }
    }
    // Upload only the rows that changed
    const first = izMin * (N + 1), count = (izMax - izMin + 1) * (N + 1);
    for (const name of ['position', 'normal', 'color']) {
      const attr = tgeo.attributes[name];
      attr.clearUpdateRanges();
      attr.addUpdateRange(first * attr.itemSize, count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  return { P, R, amp, seaY, orbit, groundMat, oceanMat, atmoMat, terrain, terrainMat, water, waterMat,
    q, setBase, groundY, findSites, updateTerrain, dig, center, n2 };
}
