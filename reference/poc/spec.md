# Space Explorer 3D: Proof of Concept Spec

## Goal

A minimal, playable 3D web prototype built with three.js. It proves three things: (1) a procedural planet that looks decent from orbit, (2) a flight/descent loop with gravity and wind, and (3) collecting a mineral on the surface. This is a throwaway PoC: no architecture concerns, no tests, no polish. It only needs to run and be playable.

## Stack

- Vite + vanilla JavaScript (no framework, no TypeScript)
- three.js (latest) as the only runtime dependency
- A small simplex-noise library (e.g. `simplex-noise`) for procedural generation
- Single-page app. `npm install && npm run dev` must be enough to run it.
- Separate standalone project folder (do not integrate with the existing Space Explorer).

## Art direction

Stylized, with smooth shading on planets, terrain and asteroids so individual triangles don't show. Ship, lander and enemies stay low-poly. All geometry is generated in code from primitives and noise. No external models or textures. Placeholder look is fine.

- Ship: a few merged primitives (cone + box wings).
- Roger (the lander): four splayed legs with footpads, a descent stage with spherical tanks, a cabin ringed by upright tanks, solar panel, dish and ladder. Show a flame under the main engine while firing, plus a point light, for readability.
- Enemies (alien ships / space pirates): simple saucer or dart shapes, red-tinted so they read as hostile.

## Game flow (four phases)

### Phase 1: Orbit dodge

- Start: the ship is in orbit near a planet. A short intro (about 3 s) shows the ship and Roger exiting (the ship hatch can be simulated by Roger spawning next to the ship and the ship drifting away).
- Roger flies with a jetpack in a space scene with the planet large in the background.
- Third-person camera behind Roger, looking toward the planet (forward view).
- Obstacles: procedural asteroids and enemy ships drifting or flying toward Roger. Colliding with one applies knockback and removes one of 3 hit points. 0 HP means game over screen with "restart".
- Survive a fixed distance or about 45 seconds to reach the atmosphere, then transition to Phase 2.

### Phase 2: Descent

- Camera switches to top-down, looking at the surface below Roger.
- Roger descends under the planet's gravity. The player has braking thrusters (hold to slow the fall) and lateral movement. Both burn fuel, and fuel is not refilled on the planet.
- **Gravity** varies per planet (parameter, e.g. 0.4 to 2.0 times a base value).
- **Wind** is a horizontal force that changes slowly over time (smooth noise on a direction vector). It visibly pushes Roger. Show a wind arrow on the HUD.
- The surface below grows in detail as altitude decreases (see "Planet generation").
- Known minerals are shown on the HUD as a compass hint so the player can steer over them.
- Landing must be braked enough to park. Above a safe speed it loses 1 HP; above a crash speed it is game over. Sideways speed counts toward the impact.

### Phase 3: Collect

- Third-person camera. Roger cannot drive on the ground: he moves by hopping (press `Space`, hold to climb, steer with `W A S D` in the air) and must brake before each touchdown.
- Every planet has several minerals, and all must be collected. Minerals are collected by contact.
  - **Surface**: glowing crystal visible on the terrain.
  - **Buried**: not on the compass until the radar (`Q`, expanding ring) finds it. Out of range the radar only reports the approximate distance; in range it marks the spot with a beacon. Parked over the spot, hold `E` to fire the laser, which digs a crater in the terrain until the mineral is exposed. The laser charge is limited, so digging in the wrong place can use it up.
  - **Underwater**: crystal at the bottom of a lake. In the water the turbines replace the thrusters and use the battery instead of fuel (tinted screen). The battery recharges slowly out of the water.

### Phase 4: Escape

- Climbing on thrusters back to the altitude where the descent began leaves the planet and ends the mission. With every mineral collected it shows "Mission complete"; with any missing it shows "Mission failed" for escaping early. Both have a restart button. A warning appears when climbing near that altitude with minerals missing. The fuel gauge marks the amount needed to escape.
- Running out of fuel on the ground, or out of battery on a lake bed, is game over.
- Losing the last HP (asteroids, enemy ships, hard landings) or crashing above the crash speed makes the lander explode: its parts fly apart inside a fireball with camera shake, then the game over screen shows. Running out of fuel or battery does not explode it.

## Planet generation (procedural)

Use one deterministic noise function `height(direction)` seeded per planet, used for both the orbital view and the surface so they match.

- **Orbital view**: a finely subdivided icosphere with shared vertices, displaced by fBm simplex noise and smoothly shaded. Vertex colors from a smooth height ramp (deep water, shallow water, sand, grass, rock, snow). A separate translucent sphere at sea level for the ocean. A simple fresnel/atmosphere shell shader (additive blue-ish rim glow).
- **Surface view (simplification instead of full LOD)**: when Roger crosses an altitude threshold in Phase 2, fade out the orbital sphere and generate a local square terrain patch (about 180 x 180 vertices, about 400 world units wide) centered under Roger's lat/lon, sampling the same `height()` function at higher frequency detail added on top. Regenerate or shift the patch if Roger drifts near its edge. The patch fades in over time and fades out toward its edge so it melts into the sphere, which sinks slightly to avoid poking through. Sky, haze and stars follow the altitude, and the camera swings from top-down to the chase view on the last stretch before landing. Perfect continuity is not required.
- Water: a flat translucent plane at sea level on the local patch. Lakes emerge where terrain is below that level.
- Planet parameters per seed: radius, gravity multiplier, wind strength, palette, sea level, noise amplitude. Provide 3 hardcoded presets (e.g. lush, desert, icy) and a `?seed=` URL parameter for random variants.
- Place the minerals around the landing point: for "underwater" pick a point below sea level, for "surface" and "buried" pick a point above it. If the planet has no suitable lake, the underwater mineral goes on the surface.

## Asteroids and enemies

- **Asteroids**: icosphere with random noise displacement, smooth shading and darker hollows, random scale and slow random rotation. Spawn ahead of Roger and recycle once they pass behind.
- **Enemy ships**: spawn from the sides and fly across or toward Roger on a straight or slightly curved path. No shooting required in the PoC; collision only.
- Collision: simple sphere-vs-sphere checks.

## Controls

- `W A S D` or arrow keys: move (thrust in the local plane; on a planet only in the air or in the water)
- `Space`: thrust up / brake / hop
- `Shift`: boost (Phase 1 only)
- Mouse: not required; keep the camera automatic per phase
- `E`: fire the digging laser (hold, while parked)
- `Q`: radar pulse
- `R`: restart

## HUD (plain DOM overlay)

- HP (3 hearts or a number)
- Phase name
- Altitude and vertical speed (Phase 2)
- Gravity multiplier and wind arrow with strength (Phase 2)
- Mineral hint / direction marker
- Fuel, battery and laser gauges, and minerals collected
- Short on-screen prompts (e.g. "Hold E to dig here with the laser")

## Implementation notes

- Fixed-timestep or simple delta-time physics; custom lightweight physics (velocity, acceleration, gravity, wind) is enough. Do not add a physics engine.
- One `main.js` plus a few modules is fine; do not over-structure.
- Keep it runnable at 60 fps on a mid-range laptop. Prefer simple materials over effects.
- Hardcode constants in one config object at the top so they are easy to tweak.

## Out of scope for the PoC

Saving, scoring, refuelling, level logic, creatures, audio, menus beyond restart, mobile controls, real LOD streaming, shooting or combat, multiple planets in one run.

## Acceptance criteria

1. `npm run dev` launches the game in the browser with no errors.
2. Phase 1 plays: asteroids and enemy ships appear, collisions cost HP, surviving leads to Phase 2.
3. Phase 2 plays: the fall visibly depends on the planet's gravity, wind visibly deflects Roger, and the planet surface becomes terrain as altitude drops.
4. Phase 3 plays: Roger hops instead of driving, and the minerals can be collected in all three placements (surface by contact, buried via radar and laser, underwater with turbines). Phase 4 plays: reaching the escape altitude completes the mission with every mineral collected, and fails it for early escape otherwise.
5. Three planet presets look clearly different from orbit, and `?seed=` gives variety.
6. Game over and mission complete screens both restart cleanly.