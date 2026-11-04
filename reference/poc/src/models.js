import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });

// Roger the lander: footpads at y=0
export function makeRoger() {
  const group = new THREE.Group();
  const metal = std(0xa8acb0, { metalness: 0.5, roughness: 0.55 });
  const gold = std(0xc9a24a, { metalness: 0.6, roughness: 0.45 });
  const dark = std(0x24346e, { metalness: 0.5, roughness: 0.3 });
  const add = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  // Thin cylinder between two points
  const strut = (a, b, r = 0.035, mat = metal) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const mesh = add(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 6), mat, 0, 0, 0);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  };

  // Descent stage: gold-wrapped deck over four spherical tanks
  add(new THREE.CylinderGeometry(0.65, 0.65, 0.4, 8), gold, 0, 0.8, 0);
  const tankGeo = new THREE.SphereGeometry(0.26, 10, 8);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    add(tankGeo, metal, x * 0.34, 0.5, z * 0.34);
    // Legs and footpads
    const foot = [x * 1.15, 0.06, z * 1.15];
    strut([x * 0.5, 0.95, z * 0.5], foot, 0.045);
    strut([x * 0.45, 0.6, z * 0.45], foot);
    add(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 10), metal, foot[0], 0.03, foot[2]);
  }

  // Ascent stage: cabin ringed by upright tanks
  add(new THREE.CylinderGeometry(0.38, 0.42, 0.65, 10), metal, 0, 1.32, 0);
  add(new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), metal, 0, 1.64, 0);
  const sideTank = new THREE.CapsuleGeometry(0.17, 0.4, 4, 10);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(sideTank, metal, x * 0.42, 1.34, z * 0.42);

  // Hatch, solar panel, dish and ladder
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12).rotateX(Math.PI / 2), gold, 0, 1.3, 0.42);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateX(Math.PI / 2), dark, 0, 1.3, 0.43);
  add(new THREE.BoxGeometry(0.05, 0.75, 0.65), dark, 0.88, 1.35, 0);
  strut([0.55, 1.35, 0], [0.86, 1.35, 0]);
  strut([-0.12, 1.98, 0], [-0.12, 2.22, 0], 0.02);
  add(new THREE.ConeGeometry(0.22, 0.1, 10, 1, true), std(0xdddddd, { side: THREE.DoubleSide }), -0.12, 2.24, 0);
  const top = [-0.42, 0.98, 0.5], bottom = [-0.72, 0.08, 0.92];
  for (const side of [-0.1, 0.1]) strut([top[0] + side, top[1], top[2]], [bottom[0] + side, bottom[1], bottom[2]], 0.015);
  for (let i = 1; i < 6; i++) {
    const k = i / 6, y = top[1] + (bottom[1] - top[1]) * k;
    const x = top[0] + (bottom[0] - top[0]) * k, z = top[2] + (bottom[2] - top[2]) * k;
    strut([x - 0.1, y, z], [x + 0.1, y, z], 0.012);
  }

  // Main engine: nozzle, hot throat and a flame shown while firing (they share a color)
  add(new THREE.CylinderGeometry(0.1, 0.24, 0.32, 10, 1, true), std(0x55585c, { side: THREE.DoubleSide }), 0, 0.46, 0);
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 2 });
  const glow = add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), glowMat, 0, 0.36, 0);
  const flame = add(new THREE.ConeGeometry(0.2, 1, 8).rotateX(Math.PI).translate(0, -0.5, 0), glowMat, 0, 0.32, 0);
  const light = new THREE.PointLight(0xff8833, 4, 10, 1.5);
  light.position.set(0, 0.1, 0);
  group.add(light);
  return { group, glow, flame, light };
}

export function makeShip() {
  const g = new THREE.Group();
  const m = std(0x8899bb, { metalness: 0.3 });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6, 8), m);
  nose.rotation.x = -Math.PI / 2;
  const wings = new THREE.Mesh(new THREE.BoxGeometry(7, 0.25, 2.2), m);
  wings.position.z = 1.5;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 1.5), m);
  tail.position.set(0, 0.9, 2.2);
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.3, 10),
    new THREE.MeshStandardMaterial({ color: 0x66ccff, emissive: 0x3399ff, emissiveIntensity: 2 }));
  engine.rotation.x = Math.PI / 2;
  engine.position.z = 3.05;
  g.add(nose, wings, tail, engine);
  return g;
}

export function makeAsteroidGeos(count) {
  const n3 = createNoise3D();
  const geos = [];
  for (let k = 0; k < count; k++) {
    const ico = new THREE.IcosahedronGeometry(1, 8);
    ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
    const geo = mergeVertices(ico, 1e-4);
    const p = geo.attributes.position, v = new THREE.Vector3();
    const col = new Float32Array(p.count * 3);
    const low = new THREE.Color(0x4a4038), high = new THREE.Color(0xa8947e), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // Broad lumps plus finer bumps; hollows are darker
      const lump = n3(v.x * 1.2 + k * 10, v.y * 1.2, v.z * 1.2);
      const bump = n3(v.x * 4 + k * 10, v.y * 4, v.z * 4);
      c.copy(low).lerp(high, 0.55 + 0.6 * (lump * 0.4 + bump * 0.6));
      col.set([c.r, c.g, c.b], i * 3);
      v.multiplyScalar(1 + 0.32 * lump + 0.07 * bump);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    geos.push(geo);
  }
  return geos;
}
export const asteroidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });

// Enemy: faces +Z (use lookAt)
export function makeEnemy(kind) {
  const g = new THREE.Group();
  const red = std(0xcc2222, { emissive: 0x440000, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff0000, emissiveIntensity: 2 });
  if (kind === 0) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.5, 14), red);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glow);
    dome.position.y = 0.25;
    g.add(disc, dome);
  } else {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 6), red);
    body.rotation.x = Math.PI / 2;
    const fins = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.15, 1), red);
    fins.position.z = -1.2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), glow);
    eye.position.set(0, 0.4, 0.6);
    g.add(body, fins, eye);
  }
  return g;
}

export function makeCrystal() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x55ffee, emissive: 0x22ccbb, emissiveIntensity: 1.5, flatShading: true });
  const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), mat);
  main.scale.y = 2;
  const s1 = main.clone(); s1.scale.set(0.5, 1, 0.5); s1.position.set(0.6, -0.4, 0.2); s1.rotation.z = -0.5;
  const s2 = main.clone(); s2.scale.set(0.4, 0.8, 0.4); s2.position.set(-0.5, -0.5, -0.2); s2.rotation.z = 0.6;
  const light = new THREE.PointLight(0x55ffee, 30, 30, 1.2);
  light.position.y = 1;
  g.add(main, s1, s2, light);
  return g;
}

export function makeScanRing() {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x66ffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.visible = false;
  return ring;
}

// Marks where the radar found a buried mineral
export function makeBeacon() {
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 60, 10),
    new THREE.MeshBasicMaterial({ color: 0x66ffff, transparent: true, opacity: 0.45, depthWrite: false }));
  beacon.visible = false;
  return beacon;
}

export function makeLaser() {
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3322 }));
  beam.visible = false;
  return beam;
}

// Dark disc under Roger, to judge the landing spot while in the air
export function makeShadow() {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
  shadow.visible = false;
  return shadow;
}

// Fireball: expanding puffs that fade out. start() places it, update() animates it.
export function makeFireball() {
  const group = new THREE.Group();
  group.visible = false;
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const mats = [0xffe9a0, 0xff9933, 0xff4411].map((color) => new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  const puffs = [];
  for (let i = 0; i < 18; i++) {
    const mesh = new THREE.Mesh(puffGeo, mats[i % mats.length]);
    mesh.renderOrder = 3;
    group.add(mesh);
    puffs.push({ mesh, dir: new THREE.Vector3(), speed: 0, size: 0 });
  }
  return {
    group,
    start(x, y, z) {
      group.position.set(x, y, z);
      group.visible = true;
      for (const p of puffs) {
        p.dir.randomDirection();
        p.speed = 1 + Math.random() * 4;
        p.size = 0.35 + Math.random() * 0.65;
        p.mesh.position.set(0, 0, 0);
      }
    },
    update(dt, k) {
      for (const p of puffs) {
        p.mesh.position.addScaledVector(p.dir, p.speed * dt * Math.max(0, 1 - k));
        p.mesh.scale.setScalar(p.size * (0.4 + Math.min(1, k * 3) * 1.8));
      }
      const fade = Math.max(0, 1 - k * 1.4);
      mats.forEach((m) => { m.opacity = fade; });
      if (fade <= 0) group.visible = false;
    },
  };
}
