// Scripted pilot used to check that POC missions can be won with the available fuel.
// Open the game with ?phase=descent&planet=<name>, then paste this into the browser
// console right after loading. It plays synchronously through window.dbg.step() and
// returns a log of the run. In the definitive game it becomes tools/reference-pilot.ts,
// driving the pure step() (see spec-definitive.md, section 6.4).
(function () {
  const { rp, vel, keys, minerals, step, planet } = window.dbg;
  const dt = 1 / 60;
  const st = () => window.dbg.state;
  const log = [];
  let n = 0;
  const tap = (c) => {
    dispatchEvent(new KeyboardEvent('keydown', { code: c }));
    dispatchEvent(new KeyboardEvent('keyup', { code: c }));
  };
  const steer = (dx, dz) => {
    const d = Math.hypot(dx, dz) || 1;
    const sp = Math.min(d * 0.8, 12);
    const wx = (dx / d) * sp, wz = (dz / d) * sp;
    keys.KeyD = wx - vel.x > 1;
    keys.KeyA = wx - vel.x < -1;
    keys.KeyS = wz - vel.z > 1;
    keys.KeyW = wz - vel.z < -1;
  };
  const clear = () => { keys.KeyA = keys.KeyD = keys.KeyW = keys.KeyS = false; };
  const sim = () => { step(dt); n++; };

  // Descent: brake so the speed stays under a limit that shrinks with altitude
  while (st().phase === 'descent' && n < 20000) {
    const alt = rp.y - planet.groundY(rp.x, rp.z);
    keys.Space = vel.y < -Math.max(5, alt * 0.25);
    sim();
  }
  keys.Space = false;
  log.push(`landed t=${(n * dt).toFixed(0)} fuel=${st().fuel.toFixed(0)} hp=${st().hp} ${st().phase}`);

  // Collect: nearest to the landing point first, hopping along at about 12 m altitude
  const order = [...minerals].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  for (const m of order) {
    let g = 0;
    while (!m.collected && st().phase === 'surface' && g++ < 20000) {
      const dx = m.x - rp.x, dz = m.z - rp.z, d = Math.hypot(dx, dz);
      if (m.type === 'buried' && !m.detected && d < 45) tap('KeyQ');
      if (st().grounded) {
        clear();
        keys.Space = false;
        if (m.type === 'buried' && d < 1.5 && !m.exposed) {
          keys.KeyE = true;
          sim();
          if (st().laser <= 0) { log.push('laser out'); break; }
          continue;
        }
        keys.KeyE = false;
        tap('Space');
        keys.Space = true;
        sim();
        continue;
      }
      keys.KeyE = false;
      steer(dx, dz);
      const alt = rp.y - planet.groundY(rp.x, rp.z);
      const water = rp.y + 0.8 < planet.seaY;
      if (water) keys.Space = false;
      else if (d > 5) keys.Space = vel.y < (12 - alt) * 0.5;
      else keys.Space = vel.y < -Math.max(4, alt * 0.4);
      sim();
    }
    clear();
    keys.Space = false;
    keys.KeyE = false;
    log.push(`${m.type}${m.collected ? ' OK' : ' FAILED'} t=${(n * dt).toFixed(0)} fuel=${st().fuel.toFixed(0)} batt=${st().energy.toFixed(0)} laser=${st().laser.toFixed(1)} hp=${st().hp}`);
  }

  // Escape: full thrust all the way, deliberately not optimal
  const ph = st().phase;
  let g = 0;
  if (ph === 'escape') {
    if (st().grounded) tap('Space');
    keys.Space = true;
    while (st().phase === 'escape' && g++ < 20000) sim();
    keys.Space = false;
  }
  log.push(`from ${ph} to ${st().phase} t=${(n * dt).toFixed(0)} fuel=${st().fuel.toFixed(0)}`);
  log.push(`${document.getElementById('ovTitle').innerText}: ${document.getElementById('ovText').innerText}`);
  log.push(`types=${minerals.map((m) => m.type).join(',')}`);
  return log;
})();
