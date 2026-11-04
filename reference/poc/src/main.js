import * as THREE from 'three';
import { pickParams, createPlanet } from './planet.js';
import * as M from './models.js';

const CFG = {
  introTime: 3,
  explosionTime: 2.2, debrisSpeed: 9, explosionShake: 0.5,
  // Phase 1
  p1Duration: 45, forwardSpeed: 40, boostMul: 2, p1Accel: 60, p1Drag: 2.5, p1FieldX: 60, p1FieldY: 35,
  asteroidCount: 45, enemyCount: 5, knockback: 25, invuln: 1.5,
  // Phase 2
  p2StartAlt: 700, terrainAlt: 320, fadeTime: 2, terrainSink: 15, camBlendLow: 12, camBlendHigh: 80, baseGravity: 6, thrust: 22, vDrag: 0.12,
  hAccel: 25, hDrag: 0.8, safeLand: 10, crashSpeed: 30, topCam: 25,
  // Fuel powers the thrusters, the battery powers the turbines
  fuelMax: 100, fuelBurn: 2, sideBurn: 0.5, hopSpeed: 10, hopFuel: 2,
  energyMax: 100, turbineBurn: 6, solarCharge: 1.5, turbineUp: 14, turbineAccel: 20, waterDrag: 2, waterGravity: 0.35,
  // Phase 3
  mineralCounts: { underwater: 1, buried: 1, surface: 1 }, contactRadius: 3,
  scanRadius: 50, scanReveal: 6, scanTime: 1,
  laserMax: 6, digRate: 1.5, craterRadius: 6, buriedDepth: 3,
  // Escape happens at p2StartAlt
  escapeArmMargin: 100, escapeWarnMargin: 200,
  // Terrain
  planetDetail: 100,
  patchSize: 400, patchRes: 180, recenterMargin: 90,
};

// ---------- Setup ----------
const url = new URLSearchParams(location.search);
const P = pickParams(url);
const planet = createPlanet(P, CFG);
const R = planet.R;

const sites = planet.findSites(CFG.mineralCounts);
planet.orbit.quaternion.copy(planet.q);

const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000005);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 30000);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0xbbccff, 0x332211, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(100, 80, 60);
scene.add(sun);

const starGeo = new THREE.BufferGeometry();
const sp = [];
for (let i = 0; i < 3000; i++) {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(15000);
  sp.push(v.x, v.y, v.z);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true }));
scene.add(stars);

scene.add(planet.orbit, planet.terrain, planet.water);

const roger = M.makeRoger();
scene.add(roger.group);
const rp = roger.group.position;
roger.group.visible = false;

const ship = M.makeShip();
ship.position.set(-6, 0.5, -3);
scene.add(ship);

// Crystals keep their lights in the scene (at zero) so showing one doesn't recompile materials
function setCrystal(m, on) {
  m.mesh.children.forEach((c) => {
    if (c.isPointLight) c.intensity = on ? 30 : 0;
    else c.visible = on;
  });
}
const minerals = sites.map((s) => {
  const gy = planet.groundY(s.x, s.z);
  const m = { ...s, pos: new THREE.Vector3(s.x, s.type === 'buried' ? gy - CFG.buriedDepth : gy + 1.2, s.z),
    mesh: M.makeCrystal(), beacon: M.makeBeacon(), beaconT: 0,
    collected: false, exposed: s.type !== 'buried', detected: false };
  m.mesh.position.copy(m.pos);
  m.beacon.renderOrder = 3;
  scene.add(m.mesh, m.beacon);
  setCrystal(m, false);
  return m;
});
const ring = M.makeScanRing();
const laserBeam = M.makeLaser();
const shadow = M.makeShadow();
const fireball = M.makeFireball();
// Transparent overlays draw after the terrain, which is transparent too
ring.renderOrder = shadow.renderOrder = 3;
scene.add(ring, laserBeam, shadow, fireball.group);

const rand = (a, b) => a + Math.random() * (b - a);

// Asteroids
const astGeos = M.makeAsteroidGeos(6);
const asteroids = [];
for (let i = 0; i < CFG.asteroidCount; i++) {
  const mesh = new THREE.Mesh(astGeos[i % astGeos.length], M.asteroidMat);
  scene.add(mesh);
  const a = { mesh, r: 1, spin: new THREE.Vector3(), drift: new THREE.Vector3() };
  spawnAsteroid(a, true);
  asteroids.push(a);
}
function spawnAsteroid(a, initial) {
  const aimed = Math.random() < 0.15;
  a.mesh.position.set(
    rp.x + (aimed ? rand(-4, 4) : rand(-CFG.p1FieldX, CFG.p1FieldX)),
    rp.y + (aimed ? rand(-4, 4) : rand(-CFG.p1FieldY, CFG.p1FieldY)),
    initial ? -rand(120, 700) : -rand(500, 700));
  const s = rand(1, 5);
  a.mesh.scale.setScalar(s);
  a.r = s * 0.9;
  a.spin.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));
  a.drift.set(rand(-2, 2), rand(-2, 2), rand(-5, 5));
}

// Enemies
const enemies = [];
for (let i = 0; i < CFG.enemyCount; i++) {
  const mesh = M.makeEnemy(i % 2);
  mesh.visible = false;
  scene.add(mesh);
  enemies.push({ mesh, active: false, timer: rand(2, 8), vel: new THREE.Vector3(), curve: 0, life: 0, r: 2.2 });
}
function spawnEnemy(e) {
  const side = Math.random() < 0.5 ? -1 : 1;
  e.mesh.position.set(rp.x + side * rand(90, 130), rp.y + rand(-20, 20), -rand(60, 160));
  const target = new THREE.Vector3(rp.x + rand(-3, 3), rp.y + rand(-3, 3), rand(-5, 5));
  e.vel.copy(target).sub(e.mesh.position).normalize().multiplyScalar(rand(30, 45));
  e.curve = rand(-10, 10);
  e.life = 0;
  e.active = true;
  e.mesh.visible = true;
}

// ---------- Input ----------
const keys = {};
let scanRequested = false, hopRequested = false;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyQ' && !e.repeat) scanRequested = true;
  // A fresh press only: holding Space to brake must not bounce Roger off the ground
  if (e.code === 'Space' && !e.repeat) hopRequested = true;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
// Without this, a key released while the window is unfocused stays "pressed"
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const moveX = () => (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
const moveY = () => (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
document.getElementById('restart').onclick = restart;
function restart() { location.reload(); }

// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
let msg = '', msgT = 0;
function flashMsg(text, t = 3) { msg = text; msgT = t; }
function setArrow(el, dx, dz) { el.style.transform = `rotate(${Math.atan2(dz, dx) * 180 / Math.PI}deg)`; }
function flashScreen() {
  $('flash').style.transition = 'none'; $('flash').style.opacity = 1;
  requestAnimationFrame(() => { $('flash').style.transition = 'opacity .4s'; $('flash').style.opacity = 0; });
}
function damage(text) {
  if (hp <= 0) return;
  if (!url.has('god')) hp--;
  invuln = CFG.invuln;
  flashScreen();
  flashMsg(text, 1.5);
  if (hp <= 0) explode('Roger took too much damage and exploded.');
}
function endGame(title, text) {
  phase = 'end';
  $('ovTitle').textContent = title; $('ovText').textContent = text;
  $('overlay').style.display = 'flex';
}

// ---------- State ----------
let phase = 'intro', t = 0, hp = 3, invuln = 0, dist = 0;
const vel = new THREE.Vector3();
const wind = new THREE.Vector3();
let terrainOn = false, fade = 0, scanT = -1, scanCd = 0;
let explosionT = 0, explosionText = '', explosionGravity = 0, debris = [], camBase = null;
const isOver = () => phase === 'end' || phase === 'exploding';
let fuel = CFG.fuelMax, energy = CFG.energyMax, laser = CFG.laserMax, grounded = false, firing = null, escapeArmed = false;
const sky = new THREE.Color(P.atmo).multiplyScalar(0.6);
const goalDist = CFG.forwardSpeed * CFG.p1Duration;

function planetOrbitPos(prog) {
  // Follows Roger with a little parallax, so it stays in view however far he moves
  const px = rp.x - 200 * Math.tanh(rp.x / 200), py = rp.y - 200 * Math.tanh(rp.y / 200);
  planet.orbit.position.set(px, py - R * 0.75, -THREE.MathUtils.lerp(R * 5, R * 1.6, prog));
}
planetOrbitPos(0);

function startOrbit() {
  phase = 'orbit';
  flashMsg('WASD move · Space up · Shift boost — survive until the atmosphere!', 5);
}

function startDescent() {
  phase = 'descent';
  asteroids.forEach((a) => (a.mesh.visible = false));
  enemies.forEach((e) => (e.mesh.visible = false));
  ship.visible = false;
  planet.orbit.position.set(0, -R, 0);
  rp.set(0, CFG.p2StartAlt, 0);
  roger.group.rotation.set(0, 0, 0);
  roger.flame.scale.y = 1;
  vel.set(0, -8, 0);
  // Sky + fog from here on, so the air thickens smoothly on the way down
  scene.background = sky.clone();
  scene.fog = new THREE.Fog(sky.clone(), 2500, 8000);
  updateAtmosphere();
  // Hides the cut from the orbit view (and any material recompile hitch)
  $('entry').style.transition = 'none'; $('entry').style.opacity = 1;
  requestAnimationFrame(() => { $('entry').style.transition = 'opacity 1.4s'; $('entry').style.opacity = 0; });
  flashMsg('Atmosphere reached! Hold Space to brake (burns fuel), WASD to steer.', 5);
}

function showTerrain() {
  terrainOn = true;
  planet.updateTerrain(Math.round(rp.x), Math.round(rp.z));
  planet.terrain.visible = planet.water.visible = true;
  minerals.forEach((m) => { if (m.exposed) setCrystal(m, true); });
}

function updateFade(dt) {
  if (!terrainOn || fade >= 1) return;
  fade = Math.min(1, fade + dt / CFG.fadeTime);
  planet.terrainMat.opacity = fade;
  planet.waterMat.opacity = 0.6 * fade;
  // The sphere sinks so it can't poke through the patch, and stays visible around it
  planet.orbit.position.y = -R - CFG.terrainSink * fade;
}

// Sky, haze and stars follow the altitude: k is 0 near the ground and 1 at the edge of space
function updateAtmosphere() {
  const k = THREE.MathUtils.clamp((rp.y - 100) / (CFG.p2StartAlt - 100), 0, 1);
  scene.background.copy(sky).multiplyScalar(1 - k);
  scene.fog.color.copy(scene.background);
  scene.fog.near = THREE.MathUtils.lerp(60, 2500, k);
  scene.fog.far = THREE.MathUtils.lerp(170, 8000, k);
  stars.material.opacity = k;
  stars.visible = k > 0;
  planet.atmoMat.uniforms.opacity.value = THREE.MathUtils.clamp((rp.y - 100) / 200, 0, 1);
  planet.orbit.visible = rp.y > 120;
}

function recenter() {
  const c = planet.center, lim = CFG.patchSize / 2 - CFG.recenterMargin;
  if (Math.abs(rp.x - c.x) > lim || Math.abs(rp.z - c.z) > lim) planet.updateTerrain(Math.round(rp.x), Math.round(rp.z));
}

function startSurface() {
  phase = 'surface';
  camera.up.set(0, 1, 0);
  camera.position.set(rp.x, Math.max(rp.y + 8, planet.groundY(rp.x, rp.z + 16) + 2), rp.z + 16);
}

// ---------- Update per phase ----------
function updateIntro(dt) {
  t += dt;
  if (t > 0.6) roger.group.visible = true;
  ship.position.add(new THREE.Vector3(-2, 0.5, -3).multiplyScalar(dt));
  ship.rotation.y += 0.1 * dt;
  rp.set(Math.min(0, -2.5 + t * 2), 0, 0);
  camera.position.set(3, 2.5, 9);
  camera.lookAt(-1.5, 0, -2);
  if (t >= CFG.introTime) startOrbit();
}

function updateOrbit(dt) {
  const boost = keys.ShiftLeft || keys.ShiftRight;
  const fwd = CFG.forwardSpeed * (boost ? CFG.boostMul : 1);
  dist += fwd * dt;
  const prog = Math.min(1, dist / goalDist);

  const ix = moveX();
  const iy = Math.min(1, moveY() + (keys.Space ? 1 : 0));
  vel.x += (ix * CFG.p1Accel - vel.x * CFG.p1Drag) * dt;
  vel.y += (iy * CFG.p1Accel - vel.y * CFG.p1Drag) * dt;
  rp.x += vel.x * dt; rp.y += vel.y * dt;
  roger.group.rotation.set(-0.3 + vel.y * 0.01, 0, -vel.x * 0.02);
  roger.light.intensity = boost ? 10 : 4;
  roger.flame.scale.y = boost ? 1.6 : 1;

  if (ship.visible) { ship.position.z += fwd * dt; if (ship.position.z > 30) ship.visible = false; }

  const rc = rp.clone().setY(rp.y + 0.9);
  for (const a of asteroids) {
    const m = a.mesh;
    m.position.z += fwd * dt;
    m.position.addScaledVector(a.drift, dt);
    m.rotation.x += a.spin.x * dt; m.rotation.y += a.spin.y * dt;
    // Wrap around Roger so flying sideways can't escape the field
    if (Math.abs(m.position.x - rp.x) > CFG.p1FieldX) m.position.x -= Math.sign(m.position.x - rp.x) * 2 * CFG.p1FieldX;
    if (Math.abs(m.position.y - rp.y) > CFG.p1FieldY) m.position.y -= Math.sign(m.position.y - rp.y) * 2 * CFG.p1FieldY;
    if (m.position.z > 15) spawnAsteroid(a, false);
    else if (invuln <= 0 && m.position.distanceTo(rc) < a.r + 0.8) {
      vel.add(rc.clone().sub(m.position).normalize().multiplyScalar(CFG.knockback));
      spawnAsteroid(a, false);
      damage('Hit by an asteroid!');
    }
  }
  for (const e of enemies) {
    if (!e.active) { e.timer -= dt; if (e.timer <= 0 && prog < 0.95) spawnEnemy(e); continue; }
    const m = e.mesh;
    e.life += dt;
    m.position.addScaledVector(e.vel, dt);
    m.position.y += Math.sin(e.life * 2) * e.curve * dt;
    m.lookAt(m.position.clone().add(e.vel));
    if (m.position.z > 20 || e.life > 10) { e.active = false; m.visible = false; e.timer = rand(1, 4); }
    else if (invuln <= 0 && m.position.distanceTo(rc) < e.r + 0.8) {
      vel.add(rc.clone().sub(m.position).normalize().multiplyScalar(CFG.knockback));
      e.active = false; m.visible = false; e.timer = rand(2, 5);
      damage('Rammed by a pirate ship!');
    }
  }
  roger.group.visible = invuln <= 0 || Math.floor(invuln * 10) % 2 === 0;

  planetOrbitPos(prog);
  camera.position.set(rp.x, rp.y + 2.6, 10);
  camera.lookAt(rp.x, rp.y + 0.5, -30);

  $('info').innerHTML = `Distance to atmosphere: ${Math.round((1 - prog) * 100)}%<br>${boost ? 'BOOST' : ''}`;
  if (prog >= 1 && phase === 'orbit') { roger.group.visible = true; startDescent(); }
}

// ---------- On the planet: thrusters in the air, turbines in the water ----------
const inWater = () => terrainOn && rp.y + 0.8 < planet.seaY;
const gravity = () => CFG.baseGravity * P.gravity;
const allCollected = () => minerals.every((m) => m.collected);
const isKnown = (m) => m.type !== 'buried' || m.detected;

function strand(text) {
  if (!url.has('god')) endGame('Game Over', text);
}

function land() {
  const impact = Math.hypot(vel.y, Math.hypot(vel.x, vel.z) * 0.5);
  vel.set(0, 0, 0);
  rp.y = planet.groundY(rp.x, rp.z);
  grounded = true;
  roger.group.rotation.set(0, 0, 0);
  if (impact > CFG.crashSpeed && !url.has('god')) { explode(`Roger hit the ground at ${impact.toFixed(0)} m/s and exploded.`); return; }
  if (impact > CFG.safeLand) damage(`Hard landing! (${impact.toFixed(1)} m/s)`);
  else flashMsg(`Parked safely (${impact.toFixed(1)} m/s).`, 2);
  if (hp > 0 && phase === 'descent') startSurface();
}

function updateFlight(dt) {
  t += dt;
  const wa = planet.n2(t * 0.05, 3.7) * Math.PI * 2;
  const ws = P.wind * (0.6 + 0.4 * planet.n2(t * 0.1, 9.1));
  wind.set(Math.cos(wa) * ws, 0, Math.sin(wa) * ws);

  const ix = moveX(), iz = -moveY(), space = keys.Space;
  firing = null;
  if (inWater()) {
    grounded = false;
    const powered = energy > 0;
    if (powered && (space || ix || iz)) {
      energy = Math.max(0, energy - CFG.turbineBurn * dt);
      firing = 'water';
    }
    vel.y += (-gravity() * CFG.waterGravity + (space && powered ? CFG.turbineUp : 0) - CFG.waterDrag * vel.y) * dt;
    vel.x += ((powered ? ix * CFG.turbineAccel : 0) - CFG.waterDrag * vel.x) * dt;
    vel.z += ((powered ? iz * CFG.turbineAccel : 0) - CFG.waterDrag * vel.z) * dt;
  } else {
    energy = Math.min(CFG.energyMax, energy + CFG.solarCharge * dt);
    if (grounded) {
      vel.set(0, 0, 0);
      if (hopRequested && fuel > 0) {
        grounded = false;
        vel.y = CFG.hopSpeed;
        fuel = Math.max(0, fuel - CFG.hopFuel);
      } else if ((ix || iz) && msgT <= 0) flashMsg("Roger can't drive on the ground: press Space to hop.", 2);
    }
    if (!grounded) {
      const thrust = space && fuel > 0, side = (ix || iz) && fuel > 0;
      fuel = Math.max(0, fuel - ((thrust ? CFG.fuelBurn : 0) + (side ? CFG.sideBurn : 0)) * dt);
      if (thrust || side) firing = 'air';
      vel.y += (-gravity() + (thrust ? CFG.thrust : 0) - CFG.vDrag * vel.y) * dt;
      vel.x += (wind.x + (side ? ix * CFG.hAccel : 0) - CFG.hDrag * vel.x) * dt;
      vel.z += (wind.z + (side ? iz * CFG.hAccel : 0) - CFG.hDrag * vel.z) * dt;
    }
  }
  hopRequested = false;
  rp.addScaledVector(vel, dt);

  const ground = planet.groundY(rp.x, rp.z);
  if (grounded) rp.y = ground; // follows the floor of a crater being dug
  const alt = rp.y - ground;
  if (!terrainOn && alt < CFG.terrainAlt) showTerrain();
  updateFade(dt);
  if (terrainOn) recenter();

  if (inWater()) {
    if (rp.y <= ground) {
      if (-vel.y > CFG.safeLand) damage(`Hit the lake bed! (${(-vel.y).toFixed(1)} m/s)`);
      rp.y = ground;
      vel.y = Math.max(0, vel.y);
      if (energy <= 0 && !isOver()) strand('The battery died underwater: the turbines cannot lift Roger out.');
    }
  } else if (!grounded && rp.y <= ground) land();
  if (isOver()) return;
  if (grounded && fuel <= 0) strand('Out of fuel: Roger is stranded on the planet.');
  if (isOver()) return;

  if (!grounded) roger.group.rotation.set(vel.z * 0.03, 0, -vel.x * 0.03);
  roger.light.intensity = firing ? 12 : 1;
  roger.flame.visible = !!firing;
  const flame = firing === 'water' ? 0x3399ff : 0xff6600;
  roger.light.color.setHex(flame);
  roger.glow.material.emissive.setHex(flame);
  $('tint').style.display = rp.y + 1.5 < planet.seaY ? 'block' : 'none';

  shadow.visible = terrainOn && alt > 1 && !inWater();
  if (shadow.visible) shadow.position.set(rp.x, Math.max(ground, planet.seaY) + 0.2, rp.z);

  if (terrainOn) { updateTools(dt); checkMinerals(dt); }

  const chase = new THREE.Vector3(rp.x, rp.y + 8, rp.z + 16);
  // Rise until no hill stands between the camera and the lander
  for (const f of [0.25, 0.5, 0.75, 1]) {
    const clear = planet.groundY(rp.x, rp.z + 16 * f) + 1.5;
    chase.y = Math.max(chase.y, rp.y + 1.5 + (clear - rp.y - 1.5) / f);
  }
  // Top-down when high up, chase view near the ground, swinging between them
  const camK = THREE.MathUtils.smoothstep(alt, CFG.camBlendLow, CFG.camBlendHigh);
  const camTarget = chase.lerp(new THREE.Vector3(rp.x, rp.y + CFG.topCam, rp.z), camK);
  if (phase === 'descent') camera.position.copy(camTarget);
  else camera.position.lerp(camTarget, Math.min(1, 5 * dt));
  camera.up.set(0, 1, 0).lerp(new THREE.Vector3(0, 0, -1), camK).normalize();
  camera.lookAt(rp.x, rp.y + 1.5 * (1 - camK), rp.z);

  updateAtmosphere();

  // Leaving at the altitude where the descent began ends the mission, won or not.
  // Armed only after a real descent, so holding Space while entering can't end it.
  if (rp.y < CFG.p2StartAlt - CFG.escapeArmMargin) escapeArmed = true;
  if (escapeArmed && rp.y >= CFG.p2StartAlt) {
    const got = minerals.filter((m) => m.collected).length;
    if (allCollected()) endGame('Mission Complete', `Roger left ${P.name} with ${got} minerals and ${fuel.toFixed(0)}% fuel to spare.`);
    else endGame('Mission Failed', `Early escape: Roger left ${P.name} with only ${got} of ${minerals.length} minerals.`);
    return;
  }
  if (escapeArmed && !allCollected() && vel.y > 0 && rp.y > CFG.p2StartAlt - CFG.escapeWarnMargin && msgT <= 0) {
    flashMsg(`Warning: leaving the planet now fails the mission (${Math.ceil(CFG.p2StartAlt - rp.y)} m left).`, 0.5);
  }

  const impact = Math.hypot(vel.y, Math.hypot(vel.x, vel.z) * 0.5);
  $('info').innerHTML = `Altitude: ${alt.toFixed(0)} m<br>Vertical speed: ${vel.y.toFixed(1)} m/s` +
    `<br>Impact speed: <span style="color:${impact > CFG.safeLand ? '#f66' : '#6f6'}">${impact.toFixed(1)}</span> (safe &lt; ${CFG.safeLand})` +
    `<br>Gravity: ${P.gravity.toFixed(2)}x · ${inWater() ? 'Turbines' : 'Thrusters'}`;
  setArrow($('windArrow'), wind.x, wind.z);
  $('windTxt').textContent = ws.toFixed(1);
}

// Radar (Q) and digging laser (E)
function updateTools(dt) {
  scanCd -= dt;
  if (scanRequested && scanCd <= 0) {
    scanCd = CFG.scanTime + 0.5;
    scanT = 0;
    ring.position.set(rp.x, rp.y + 0.3, rp.z);
    ring.visible = true;
    const away = (m) => Math.hypot(m.x - rp.x, m.z - rp.z);
    const hidden = minerals.filter((m) => m.type === 'buried' && !m.exposed).sort((a, b) => away(a) - away(b));
    const near = hidden.filter((m) => away(m) < CFG.scanRadius);
    near.forEach((m) => { m.detected = true; m.beaconT = CFG.scanReveal; });
    if (near.length) flashMsg('Buried mineral located! Land on the beacon and dig with E.', 3);
    else if (hidden.length) flashMsg(`Weak signal: about ${Math.round(away(hidden[0]) / 10) * 10} m away. Move and scan again.`, 3);
    else flashMsg('Nothing buried nearby.', 2);
  }
  scanRequested = false;
  if (scanT >= 0) {
    scanT += dt;
    const k = scanT / CFG.scanTime;
    ring.scale.setScalar(Math.max(0.01, k * CFG.scanRadius));
    ring.material.opacity = 0.8 * (1 - k);
    if (k >= 1) { scanT = -1; ring.visible = false; }
  }

  const digging = keys.KeyE && grounded && laser > 0;
  laserBeam.visible = digging;
  if (keys.KeyE && msgT <= 0) {
    if (!grounded) flashMsg('Land before firing the laser.', 1);
    else if (laser <= 0) flashMsg('Laser depleted.', 1);
  }
  if (digging) {
    laser = Math.max(0, laser - dt);
    planet.dig(rp.x, rp.z, CFG.digRate * dt);
    const from = new THREE.Vector3(rp.x, rp.y + 0.6, rp.z + 0.6);
    const to = new THREE.Vector3(rp.x, planet.groundY(rp.x, rp.z + 1.3), rp.z + 1.3);
    laserBeam.position.copy(from).add(to).multiplyScalar(0.5);
    laserBeam.scale.y = from.distanceTo(to);
    laserBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  }
}

function checkMinerals(dt) {
  const body = new THREE.Vector3(rp.x, rp.y + 0.9, rp.z);
  for (const m of minerals) {
    if (m.collected) continue;
    m.mesh.rotation.y += dt;
    if (m.type === 'buried') {
      m.beaconT -= dt;
      m.beacon.visible = m.beaconT > 0 && !m.exposed;
      m.beacon.position.set(m.x, planet.groundY(m.x, m.z) + 30, m.z);
      if (!m.exposed && planet.groundY(m.x, m.z) <= m.pos.y + 0.5) {
        m.exposed = true;
        setCrystal(m, true);
        flashMsg('Mineral exposed! Touch it to collect.', 2);
      }
    }
    if (m.exposed && body.distanceTo(m.pos) < CFG.contactRadius) {
      m.collected = true;
      setCrystal(m, false);
      flashMsg(`Collected the ${m.type} mineral!`, 2);
    }
  }
  if (phase === 'surface' && allCollected()) {
    phase = 'escape';
    flashMsg('All minerals collected! Hold Space to escape the planet.', 6);
  }
}

function surfacePrompt() {
  if (phase === 'escape') return grounded ? 'Press and hold Space to escape' : `Keep climbing: ${Math.ceil(CFG.p2StartAlt - rp.y)} m to escape`;
  if (inWater()) return 'Turbines on: WASD to swim, Space to rise (uses battery)';
  const near = minerals.find((m) => m.type === 'buried' && m.detected && !m.exposed && Math.hypot(m.x - rp.x, m.z - rp.z) < CFG.craterRadius);
  if (near && grounded) return laser > 0 ? 'Hold E to dig here with the laser' : 'Laser depleted';
  if (grounded && minerals.some((m) => !m.collected && !isKnown(m))) return 'Space: hop · WASD: steer in the air · Q: radar for buried minerals';
  return grounded ? 'Space: hop · WASD: steer in the air' : 'Hold Space to brake before touching down';
}

// The lander's own parts fly apart inside a fireball, then the game over screen shows
function explode(text) {
  explosionText = text;
  explosionGravity = phase === 'orbit' || phase === 'intro' ? 0 : gravity();
  explosionT = 0;
  phase = 'exploding';
  hp = 0;
  firing = null;
  laserBeam.visible = shadow.visible = roger.flame.visible = false;
  roger.group.visible = true;
  flashScreen();
  flashMsg('', 0);
  debris = roger.group.children.filter((c) => c.isMesh && c !== roger.flame).map((mesh) => {
    const v = mesh.position.clone().sub(new THREE.Vector3(0, 1, 0));
    if (v.lengthSq() < 0.01) v.randomDirection();
    v.normalize().multiplyScalar(rand(CFG.debrisSpeed * 0.4, CFG.debrisSpeed));
    v.y += rand(0, CFG.debrisSpeed * 0.5);
    return { mesh, v, spin: new THREE.Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), rest: false };
  });
  fireball.start(rp.x, rp.y + 1, rp.z);
  roger.light.color.setHex(0xffaa55);
  roger.light.distance = 60;
  camBase = null;
}

function updateExplosion(dt) {
  explosionT += dt;
  roger.group.visible = true; // the damage blink may have just hidden it
  const k = explosionT / CFG.explosionTime;
  if (!camBase) camBase = camera.position.clone();
  // Camera shake that dies down
  const shake = Math.max(0, 1 - k * 2) * CFG.explosionShake;
  camera.position.copy(camBase).add(new THREE.Vector3(rand(-shake, shake), rand(-shake, shake), rand(-shake, shake)));
  roger.light.intensity = 300 * Math.max(0, 1 - k * 2.5);
  fireball.update(dt, k);
  for (const d of debris) {
    if (d.rest) continue;
    d.v.y -= explosionGravity * dt;
    d.mesh.position.addScaledVector(d.v, dt);
    d.mesh.rotation.x += d.spin.x * dt;
    d.mesh.rotation.y += d.spin.y * dt;
    d.mesh.rotation.z += d.spin.z * dt;
    if (terrainOn) {
      const floor = planet.groundY(rp.x + d.mesh.position.x, rp.z + d.mesh.position.z) - rp.y + 0.1;
      if (d.mesh.position.y < floor && d.v.y < 0) { d.mesh.position.y = floor; d.rest = true; }
    }
  }
  if (k >= 1) endGame('Game Over', explosionText);
}

function step(dt) {
  if (phase === 'end') return;
  invuln -= dt;
  msgT -= dt;
  if (phase === 'exploding') updateExplosion(dt);
  else if (phase === 'intro') updateIntro(dt);
  else if (phase === 'orbit') updateOrbit(dt);
  else updateFlight(dt);
}

// Debug: ?phase=descent or ?phase=surface skips ahead
const skip = url.get('phase');
if (skip === 'descent' || skip === 'surface') {
  roger.group.visible = true;
  startDescent();
  if (skip === 'surface') { showTerrain(); updateFade(CFG.fadeTime); rp.y = planet.groundY(0, 0); vel.set(0, 0, 0); grounded = true; startSurface(); msgT = 0; }
}

window.dbg = { loadMs: performance.now(), rp, vel, keys, minerals, step, planet, get state() { return { phase, hp, fuel, energy, laser, grounded }; } };

// ---------- Loop ----------
const clock = new THREE.Clock();
const PHASE_NAMES = { intro: 'Leaving the ship', orbit: 'Phase 1: Orbit dodge', descent: 'Phase 2: Descent', surface: 'Phase 3: Collect', escape: 'Phase 4: Escape', exploding: 'Destroyed' };
const setBar = (id, frac) => { $(id).style.width = `${frac * 100}%`; };
// Marks the fuel needed to climb out from the ground, at full thrust
let climbY = 0, climbV = 0, climbT = 0;
while (climbY < CFG.p2StartAlt) {
  climbV += (CFG.thrust - gravity() - CFG.vDrag * climbV) * 0.05;
  climbY += climbV * 0.05;
  climbT += 0.05;
}
$('fuelMark').style.left = `${(climbT * CFG.fuelBurn / CFG.fuelMax) * 100}%`;
function loop() {
  requestAnimationFrame(loop);
  step(Math.min(clock.getDelta(), 0.05));
  roger.glow.material.emissiveIntensity = 1 + roger.light.intensity * 0.2;
  stars.position.copy(camera.position);

  $('hp').textContent = '♥'.repeat(Math.max(0, hp)) + '♡'.repeat(3 - Math.max(0, hp));
  $('phase').textContent = (PHASE_NAMES[phase] || '') + ` — ${P.name}`;
  const onPlanet = phase === 'descent' || phase === 'surface' || phase === 'escape';
  $('gauges').style.display = onPlanet ? 'block' : 'none';
  $('tr').style.display = onPlanet ? 'flex' : 'none';
  $('windBox').style.display = onPlanet && !grounded && !inWater() ? 'block' : 'none';
  if (onPlanet) {
    setBar('fuelBar', fuel / CFG.fuelMax);
    setBar('energyBar', energy / CFG.energyMax);
    setBar('laserBar', laser / CFG.laserMax);
    $('mineralCount').textContent = `Minerals: ${minerals.filter((m) => m.collected).length} / ${minerals.length}`;
    const away = (m) => Math.hypot(m.x - rp.x, m.z - rp.z);
    const known = minerals.filter((m) => !m.collected && isKnown(m)).sort((a, b) => away(a) - away(b));
    $('hintArrow').style.visibility = known.length ? 'visible' : 'hidden';
    if (known.length) {
      setArrow($('hintArrow'), known[0].x - rp.x, known[0].z - rp.z);
      $('hintTxt').textContent = `${away(known[0]).toFixed(0)} m (${known[0].type})`;
    } else $('hintTxt').textContent = allCollected() ? 'done' : 'use radar';
  }
  if (phase === 'end') $('prompt').textContent = '';
  else if (msgT > 0) $('prompt').textContent = msg;
  else if (phase === 'intro') $('prompt').textContent = 'Roger exits the ship...';
  else if (phase === 'surface' || phase === 'escape') $('prompt').textContent = surfacePrompt();
  else if (phase === 'descent') $('prompt').textContent = 'Hold Space to brake before touching down';
  else $('prompt').textContent = '';

  renderer.render(scene, camera);
}
loop();
