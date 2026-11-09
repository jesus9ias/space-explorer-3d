# Space Explorer 3D: Product and Technical Spec

Status: ready for Stage 0. Version 1.2, 2026-11-04.

This document is the source of truth for the definitive game. Copy it into the new repository as `spec.md`. It stands alone: nothing here requires the proof of concept (POC) to be understood, but section 16 lists what to port from it and from the original 2D game.

**How to read it:** sections 1 to 11 define behavior and design. Section 12 holds the Gherkin scenarios. Section 13 defines the unit tests. Section 14 defines the delivery stages. If a change contradicts this spec, update the spec first, then the code.

## 1. Product overview

Space Explorer 3D is a physics-based mission game for the browser. The player is a space explorer sent to distant planets to recover minerals that could end humanity's energy crisis. On each planet the player:

1. Leaves the mothership and flies the lander through an asteroid and pirate field in orbit.
2. Descends through the atmosphere against gravity and wind, and brakes to land.
3. Hops between sites to collect every mineral, using radar and laser for buried ones and turbines for underwater ones.
4. Climbs back to the edge of the atmosphere to escape, which only counts as success with every mineral on board.

Around the missions sits a meta-game: 12 unlockable planets, a storage bay of minerals and modules, a pre-mission loadout, scores, a leaderboard and achievements.

**Pillars**

- **Fuel is the decision.** Every hop, brake and sideways burn spends what the escape will need.
- **The lander only flies.** It never drives. Moving on a planet means hopping.
- **Going back pays off.** Tools and modules found later open up items in earlier planets.
- **Optional means optional.** Every level can be completed with no modules. Modules make it easier, never possible.

**Glossary**

| Term             | Meaning                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Lander           | The player's vehicle. Four legs, main engine, turbines, laser, radar. It replaces the "rover" of the 2D game.            |
| Explorer         | The player's character in the story, always addressed as "you" or "the explorer". The game has no named character.       |
| Mission          | One attempt at a level, from the mothership to escape, failure or abort.                                                 |
| Required mineral | A mineral the level demands for success.                                                                                 |
| Module           | An optional permanent item found in a level, kept in storage and equipped in the loadout.                                |
| Tool             | A built-in capability: turbines or laser. Levels provide them, and completing a level with a tool unlocks it everywhere. |
| Cargo            | What the lander carries during a mission. Nothing in cargo is saved until the mission is completed.                      |
| Storage          | The permanent collection of minerals and modules.                                                                        |

## 2. Scope

**In scope for v1**

- 12 planets with unique data, lore, mechanics emphasis and a mission briefing.
- Level selector with sequential unlocking, planet dossier, stars and best results.
- All POC gameplay at parity, generalized to several minerals per level.
- Storage, modules, loadout and cargo rules.
- Score, stars, local leaderboard and achievements.
- 3D story intro and ending with music, built from the game's own models (section 8).
- English and Spanish, light and dark menu themes.
- Keyboard and touch controls. Music per level and sound effects for every key event.
- Versioned local saves with validation.

**Out of scope for v1**

Online leaderboard and accounts, cloud saves, any use for minerals beyond completing levels (shops, crafting, upgrades), combat, procedural levels for players, gamepad, key remapping, level editor, multiplayer. Section 15 records the decisions behind the larger ones.

## 3. Technical stack and architecture

### 3.1 Stack

| Concern           | Choice                                                                      | Reason                                                                                    |
| ----------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Language          | TypeScript, `strict: true`                                                  | Long-lived code with a large data model.                                                  |
| Build             | Vite                                                                        | Already proven in the POC.                                                                |
| 3D                | three.js, pinned version                                                    | Already proven in the POC.                                                                |
| Menus and HUD     | React 19                                                                    | Many screens now. The 2D game already uses it, so its components can be ported.           |
| Noise             | `simplex-noise`                                                             | Proven in the POC.                                                                        |
| i18n              | i18next, react-i18next                                                      | Same as the 2D game.                                                                      |
| Schema validation | zod                                                                         | Saves and level data are validated at runtime.                                            |
| Unit tests        | Vitest                                                                      | Same as the 2D game.                                                                      |
| Component tests   | React Testing Library, jsdom                                                | Presentational components are tested without a browser.                                   |
| Scenarios         | `@cucumber/cucumber` for `@sim`, Playwright with `playwright-bdd` for `@ui` | Gherkin runs as tests instead of being documentation only.                                |
| Quality           | ESLint, Prettier, `tsc --noEmit`                                            | All run in `npm run ci`. The pre-commit hook runs only ESLint and Prettier (section 3.6). |
| Hosting           | Static files on S3 and CloudFront, no backend                               | See D-05 and D-15.                                                                        |
| Infrastructure    | AWS CDK                                                                     | Deployed only from a local machine (D-15).                                                |

The repository is a monorepo with npm workspaces (D-12). Pin exact versions in Stage 0. Astro is not carried over from the 2D game: it exists there for the arcade monorepo and adds nothing to a single-page game.

### 3.2 Monorepo

```
/
  package.json     Workspaces: frontend, infra. Root scripts run each workspace.
  spec.md          This document.
  CLAUDE.md        Working instructions.
  readme.md
  frontend/        The game. Built first, and fully usable with no infra at all.
  infra/           Hosting and deployment as code. Holds only a readme until Stage 10.
  reference/poc/   Temporary copy of the POC, removed after Stage 2 (section 16).
```

- `frontend` must never import from `infra`, or the reverse. Their only link is the static build output in `frontend/dist/`.
- "CI" in this spec means `npm run ci` at the root: typecheck, lint, unit tests, `@sim` scenarios, `@ui` scenarios and build for `frontend`, then typecheck, lint, format check and tests for `infra`. The repository is local for now, so this command is the gate (D-16). The workflow in `.github/workflows/` calls this command, and publishes the frontend only if it passes (D-33).
- No domains, account values or secrets in source. Each workspace has its own `.env.example`, and the real values live only in a `.env` that git ignores (D-15).
- Claude does not read a `.env` file and does not run a deployment. The owner does both (D-15).

### 3.3 Frontend layers and dependency rules

Everything below lives in `frontend/`.

```
src/
  core/        Deterministic simulation. No three.js, DOM, React, clock or Math.random.
    flight/    thrust, gravity, wind, water, landing
    orbit/     obstacles, collisions
    terrain/   height function, craters, site logic
    tools/     radar, laser
    mission/   mission state machine, step(), events
  meta/        Pure rules: progress, storage, loadout, score, stars, achievements.
  content/     Data only: levels, modules, achievements, minerals, and their zod schema. Validated by tests.
  render/      three.js. Reads core state and draws. Holds no rules.
    models/    Mesh factories. No game state.
    views/     One view per object, with update(state, alpha). Never changes state.
  ui/          Presentational React: props, callbacks and i18n only. Holds no rules.
  app/         Composition root and the only layer with side effects other than drawing:
               game loop, input, persistence, audio, routing.
    screens/   Containers: connect state, persistence and audio to ui.
    viewmodels/ Pure functions from state to what each screen shows.
  i18n/        en.json, es.json
  intro/       Story overlays and their SVG scenes. The 3D cinematics live in render/cinematics/.
features/      Gherkin .feature files, copied from section 12.
  steps/sim/   Step definitions for @sim.
  steps/ui/    Step definitions for @ui.
  support/     Fixtures, frozen test constants, active scenario loader.
tools/         Reference pilot, level baking and balance scripts.
```

| Layer     | May import                                               | Must not import                                                   |
| --------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| `core`    | `content` types only, `simplex-noise`                    | `meta`, `render`, `ui`, `intro`, `app`, three.js, React, DOM      |
| `meta`    | `core` types, `content`                                  | `render`, `ui`, `intro`, `app`, three.js, React, DOM              |
| `content` | zod, nothing else                                        | Everything else                                                   |
| `render`  | `core`, `content`, three.js                              | `meta`, `ui`, `intro`, `app`, React                               |
| `ui`      | `core` and `meta` types, `content`, React, react-i18next | `render`, `intro`, `app`, three.js, values from `core` and `meta` |
| `intro`   | `content`, React, react-i18next                          | `core`, `meta`, `render`, `ui`, `app`, three.js                   |
| `i18n`    | Nothing                                                  | Everything                                                        |
| `app`     | Everything                                               | Nothing                                                           |
| `tools`   | `core`, `meta`, `content`                                | `render`, `ui`, `intro`, `app`                                    |

Enforce these rules with ESLint `no-restricted-imports`.

Because `ui` may not call `meta` or `render`, `app` computes everything a screen shows. For example, the briefing's resources come from a viewmodel that calls `applyLoadout`, and the Storage screen's 3D previews are built in `app` from `render` and passed to `ui` as a prop.

### 3.4 The simulation contract

```ts
function createMission(params: MissionParams, options: MissionOptions): MissionState;
function step(
  state: MissionState,
  input: InputFrame,
  dt: number,
): { state: MissionState; events: GameEvent[] };

// Effective values for one mission. The type lives in core. meta/loadout's
// applyLoadout(level, modules, unlockedTools, constants) computes it, because core may not
// import meta. The constants are a parameter because meta may import only types from core.
interface MissionParams {
  level: LevelConfig;
  tools: ToolId[];
  fuel: number;
  battery: number;
  laser: number;
  hp: number;
  shieldCharges: number;
  windFactor: number;
  safeImpact: number;
  crashImpact: number;
  radarRadius: number;
  radarShowsDirection: boolean;
  allMineralsDetected: boolean;
}

interface MissionOptions {
  orbitSeed: number; // for the seeded generator
  collectedItems: string[]; // these items do not appear in the level (STO-05)
  orbitGod?: boolean; // no orbit damage: reference pilot and development builds only
  constants?: GameConstants; // defaults to core/constants.ts. Tests pass frozen values (section 3.6)
}

interface InputFrame {
  moveX: -1 | 0 | 1; // -1 left, +1 right
  moveY: -1 | 0 | 1; // +1 forward or up, -1 back or down
  thrust: boolean; // Space held
  thrustPressed: boolean; // Space went down this frame, never true on key repeat
  boost: boolean; // Shift held, orbit only
  laser: boolean; // E held
  radarPressed: boolean; // Q went down this frame
}
```

- `step` is pure: the same state, input and `dt` always give the same result on any machine.
- Randomness comes from a seeded generator (mulberry32) whose state lives in `MissionState`.
- `app` picks a random `orbitSeed` for each mission, including a restart. Terrain and sites are fixed by the level (section 6.1).
- The app runs `step` at a fixed 60 Hz through an accumulator, capped at 5 steps per frame, and interpolates rendering.
- `core` reports what happened through `GameEvent`s (`MineralCollected`, `Damaged`, `Landed`, `LiftedOff`, `Submerged`, `Surfaced`, `Exploded`, and so on). Audio, HUD messages and achievements read those events. `core` itself never plays sound.
- Time spent paused does not advance the simulation or the mission clock.

**Why this matters:** the POC could only be tested by driving a browser, and a hidden pane dropped it to about 1 frame per second. A pure `step` lets a reference pilot and the Gherkin scenarios play thousands of frames per second in Node.

### 3.5 Engineering rules

1. Spec first: behavior changes start here, with a scenario and a decision log entry.
2. Tests first: write the failing scenario or unit test, then the code (section 3.6).
3. No magic numbers: every gameplay literal lives in `core/constants.ts` or in level data.
4. English in code and in this spec. All player-facing text comes from i18n, and `en.json` and `es.json` always have the same keys.
5. Game rules never live in `render` or `ui`.
6. Never persist in-progress mission state.
7. No `innerHTML`, `eval` or `new Function`. Everything loaded from storage goes through zod.
8. Use small commits on feature branches. `main` must always pass `npm run ci`.
9. **Definition of Done, for every stage:** scenarios green, unit tests green, `tsc`, ESLint and build clean, no console errors in a full playthrough of the affected flow, performance budgets met (section 10), both languages complete, spec and decision log updated.
10. Moving on to the next stage needs the owner's authorization.

### 3.6 Test-driven development

**The cycle.** On a feature branch: a `test:` commit with the failing tests, then a `feat:` commit that makes them pass, then any refactor. Only green work reaches `main`. The pre-commit hook runs only ESLint and Prettier, because `tsc` and the tests would block the red commit.

**Tests are locked.** An existing test is never changed without telling the owner first. This covers `.feature` files, step definitions, unit tests, fixtures and frozen constants. If a test looks wrong or blocks the work, stop and report it. Tests the spec already defines can be created without asking. Any other new test is reported to the owner.

**Active scenarios.** All scenarios are copied in Stage 0, but only those of finished or current stages run. `frontend/features/active-scenarios.json` lists their IDs by stage, and both runners build their tag filter from it. Activating a scenario never edits a `.feature` file. Active scenarios run in strict mode, so an undefined step fails.

**Where `@ui` runs.** On a development build, whose debug API (`window.dbg`, `?phase=`, `?render=off`) lets scenarios set up and read a mission. Scenarios that do not need a picture use `?render=off`, so they do not depend on a graphics card. SET-05 runs on the production build, because that is what it tests. `frontend/e2e/` holds a smoke test that draws a whole mission on a software renderer.

**Frozen constants.** Scenarios and unit tests contain literal values such as "4 units" or "75 fuel". They pass `features/support/test-constants.ts` through `MissionOptions.constants`, holding the values of section 5, so retuning `core/constants.ts` in Stage 5 does not break them. Only the reference pilot and CON-07 use the real constants.

**Where TDD applies**

| Code                                                                       | Approach                                                    |
| -------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `core`, `meta`, `content`, `app/viewmodels`, other pure functions in `app` | Strict TDD with unit tests and `@sim` scenarios             |
| `ui`, `intro`                                                              | Strict TDD with component tests, plus `@ui` scenarios       |
| `app/screens`, input, persistence                                          | `@ui` scenarios, and unit tests for anything testable alone |
| Calculations in `render` (camera, fog, phase blending, color ramp)         | Strict TDD, as pure functions                               |
| Meshes, materials and shaders in `render`                                  | Visual review and `@ui` smoke checks, with no unit tests    |

### 3.7 Component and presentation rules

- `ui` and `intro` components take everything through props and callbacks. Their only hooks are local UI state and `useTranslation`. They hold no game calculations and do not touch `localStorage`, audio or the game loop.
- One component per file.
- `app/screens` containers are the only bridge between state and `ui`, like `useRover` in the 2D game.
- `app/viewmodels` functions are pure and tested. Containers call them and hold no calculations of their own.
- `render/models` build meshes with no game state. `render/views` draw from `update(state, alpha)` and never change state.
- The HUD updates at about 10 Hz through a subscription, so React does not re-render at 60 Hz. The canvas never waits for React.

## 4. Game flow

### 4.1 Application states

```
BOOT -> INTRO (first visit) -> LEVEL_SELECT
BOOT -> LEVEL_SELECT (intro already seen)
LEVEL_SELECT <-> DOSSIER | STORAGE | LEADERBOARD | ACHIEVEMENTS | SETTINGS
LEVEL_SELECT -> BRIEFING -> MISSION -> RESULT -> LEVEL_SELECT | BRIEFING | next BRIEFING
MISSION -> MISSION (Restart from pause)
MISSION -> LEVEL_SELECT (Exit from pause)
RESULT -> MISSION (Restart from a failed or aborted mission)
RESULT -> CONGRATULATIONS -> LEVEL_SELECT (first completion of level 12)
```

Restart goes straight to a new mission with the same loadout and a new orbit seed. Replay from a completed mission goes through the briefing.

The intro is an overlay outside the mission state machine, as in the 2D game, and can be replayed from the top navigation when no mission is running.

### 4.2 Mission states

```
DEPARTURE -> ORBIT -> ENTRY -> DESCENT -> SURFACE -> ESCAPE -> COMPLETE
DESCENT -> ESCAPE (last mineral collected before the first landing)

Any flying state -> EXPLODING -> FAILED
SURFACE or ESCAPE -> FAILED (stranded)
DESCENT or SURFACE -> ABORTED (early escape)
Any live state <-> PAUSED
```

`PAUSED` is not a state in `core`. `app` holds it and simply stops calling `step`, so it can happen in any state, including `DEPARTURE` and `EXPLODING`.

| State       | Description                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DEPARTURE` | The scripted launch from the mothership's bay (section 5.1): 7 s at Launch, 2.2 s after a restart. Input ignored except pause. The mission clock does not run.                      |
| `ORBIT`     | Asteroid and pirate field. Ends when the distance goal is reached.                                                                                                                  |
| `ENTRY`     | 1.4 s bright fade that hides the cut from orbit to atmosphere and any material compilation. Gravity, drag and wind already apply, with input ignored except pause and no fuel used. |
| `DESCENT`   | Falling toward the planet until the first contact with the ground or a lake bed. Fuel starts counting here.                                                                         |
| `SURFACE`   | Hopping and collecting. Begins at the first contact with the ground or a lake bed.                                                                                                  |
| `ESCAPE`    | All required minerals on board. The player climbs to the escape altitude. The lander may still land, hop and collect items.                                                         |
| `EXPLODING` | 2.2 s explosion animation. No input.                                                                                                                                                |
| `COMPLETE`  | Escaped with all required minerals. Cargo is committed.                                                                                                                             |
| `FAILED`    | Crashed, destroyed or stranded. Cargo is lost.                                                                                                                                      |
| `ABORTED`   | Left the planet with required minerals missing. Cargo is lost.                                                                                                                      |

## 5. Mission rules

All numbers come from the POC, where they were validated with a scripted pilot. They are starting values, kept in `core/constants.ts`, and may be retuned in Stage 5. Levels and modules can override them.

### 5.1 Departure and orbit

| Constant                              | Value                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `DEPARTURE_TIME`                      | 7 s, the launch timeline below. Its frozen value stays 3 s, because it only sets when the phase changes (D-46) |
| `FORWARD_SPEED`, `BOOST_MULTIPLIER`   | 40 u/s, 2                                                                                                      |
| `ORBIT_ACCEL`, `ORBIT_DRAG`           | 60, 2.5                                                                                                        |
| `FIELD_HALF_X`, `FIELD_HALF_Y`        | 60, 35                                                                                                         |
| `AIMED_ASTEROID_CHANCE`               | 0.15                                                                                                           |
| `KNOCKBACK`, `INVULNERABLE_TIME`      | 25, 1.5 s                                                                                                      |
| `LANDER_HIT_RADIUS`                   | 0.8 u, centered at height 0.9                                                                                  |
| `ASTEROID_SCALE`                      | 1 to 5, with hit radius `scale * 0.9`                                                                          |
| `ASTEROID_SPAWN_Z`                    | 120 to 700 u ahead at the start, 500 to 700 u when recycled                                                    |
| `ASTEROID_RECYCLE_Z`                  | 15 u behind the lander                                                                                         |
| `ASTEROID_DRIFT`                      | Up to ±2 u/s on X and Y, ±5 u/s on Z                                                                           |
| `AIMED_ASTEROID_SPREAD`               | ±4 u around the lander                                                                                         |
| `PIRATE_HIT_RADIUS`                   | 2.2 u                                                                                                          |
| `PIRATE_SPAWN`                        | 90 to 130 u to either side, ±20 u on Y, 60 to 160 u ahead                                                      |
| `PIRATE_AIM_SPREAD`                   | ±3 u on X and Y, ±5 u on Z                                                                                     |
| `PIRATE_SPEED`                        | 30 to 45 u/s                                                                                                   |
| `PIRATE_CURVE`                        | ±10, as `y += sin(life * 2) * curve * dt`                                                                      |
| `PIRATE_MAX_LIFE`, `PIRATE_RECYCLE_Z` | 10 s, 20 u behind the lander                                                                                   |
| `PIRATE_FIRST_DELAY`                  | 2 to 8 s                                                                                                       |
| `PIRATE_RESPAWN_DELAY`                | 1 to 4 s after leaving, 2 to 5 s after a hit                                                                   |
| `PIRATE_SPAWN_END`                    | No new pirates after 95% of the distance goal                                                                  |

`level.orbit.asteroids` is the number of asteroids alive at once. `level.orbit.pirates` is the size of the pirate pool.

**The launch.** The mission starts inside the mothership's bay, with the lander lying on its cradle and its engine toward the camera. The timings live in `content/launch.ts`:

| Step   | Seconds | What happens                                                                                                                                                                |
| ------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Door   | 2       | The bay door slides open and the planet shows beyond it.                                                                                                                    |
| Signal | 2.4     | Three red lights turn green one by one, each after 0.8 s. A green light is also brighter, and the HUD counts them in words, so color is not the only signal (section 10.3). |
| Hold   | 0.4     | All three lights stay green.                                                                                                                                                |
| Exit   | 2.2     | The engine lights and the lander flies out, reaching `FORWARD_SPEED` as the player takes control.                                                                           |

- The exit is drawn by moving the bay backward past the lander and the camera. The lander's position in `core` does not change, so `ORBIT` starts where it always did.
- While the launch runs, obstacles are drawn further away by the distance still to fly, so they keep a steady approach when `ORBIT` starts. Their positions in `core` do not change.
- The camera moves from a higher view in the bay, with the lander below the planet, to the orbit camera by the end of the exit.
- Launching from the briefing plays the whole timeline. A restart, from pause or from the result screen, plays only the exit: door open and lights green (D-45).
- The bay is never seen from the outside in a mission, because the camera always looks forward.

**The lander in orbit** lies with its top forward and its engine toward the camera, with the ladder facing up, from the bay until the cut to the atmosphere, whose fade hides the change back to upright. It pitches with `vy` and banks with `vx` around its center. That center stays on the collision sphere (`LANDER_CENTER_HEIGHT`), so what the player sees is what can be hit.

- The camera is third-person behind the lander, looking at the planet, which grows as distance is covered.
- `W`/`Up` and `Space` move up, `S`/`Down` move down, `A`/`Left` and `D`/`Right` move sideways. `Shift` doubles forward speed.
- There are **no invisible walls**. The planet follows the lander with slight parallax, and asteroids that fall outside the field wrap to the opposite side, so flying sideways neither blocks the player nor escapes the field.
- Asteroids spawn ahead and recycle once they pass behind. A share of them aim at the lander's position when spawned.
- Pirates spawn from the sides and fly at the lander along a slightly curved path. They do not shoot.
- A collision uses sphere checks. It removes 1 HP (or a shield charge), applies knockback, recycles the obstacle and grants invulnerability, shown by blinking.
- Orbit does not use fuel.
- The goal is `forwardSpeed x level.orbitDuration` in distance.

### 5.2 Flight on the planet

Up is +Y. Local coordinates are metres around the landing point. `A`/`D` map to X and `W`/`S` to Z, so `W` is away from the chase camera and "up" on the top-down view.

| Constant                      | Value                                 |
| ----------------------------- | ------------------------------------- |
| `START_ALTITUDE`              | 700 m (absolute Y)                    |
| `ENTRY_SPEED`                 | 8 m/s downward, at `x = z = 0`        |
| `BASE_GRAVITY`                | 6 m/s², multiplied by `level.gravity` |
| `THRUST`                      | 22 m/s²                               |
| `V_DRAG`                      | 0.12 /s                               |
| `H_ACCEL`, `H_DRAG`           | 25 m/s², 0.8 /s                       |
| `FUEL_BURN`, `SIDE_BURN`      | 2 and 0.5 units/s                     |
| `HOP_SPEED`, `HOP_FUEL`       | 10 m/s, 2 units                       |
| `SAFE_IMPACT`, `CRASH_IMPACT` | 10 and 30 m/s                         |
| `STRANDED_TIMEOUT`            | 3 s                                   |

Each step in the air:

```
ay = -g + (thrust && fuel > 0 ? THRUST : 0) - V_DRAG * vy
ax = wind.x + (side && fuel > 0 ? moveX * H_ACCEL : 0) - H_DRAG * vx
az = wind.z + (side && fuel > 0 ? -moveY * H_ACCEL : 0) - H_DRAG * vz
```

- **Integration** is semi-implicit Euler: velocity first, then position with the new velocity.
- **Burn.** `side` means `moveX` or `moveY` is not 0. `FUEL_BURN` and `SIDE_BURN` add up when both are in use. A diagonal is not normalized and uses one `SIDE_BURN`.
- **Wind** is a horizontal force from smooth noise over mission time: angle `noise(t * 0.05, 3.7) * 2π`, strength `level.wind * (0.6 + 0.4 * noise(t * 0.1, 9.1))`. It applies only while airborne and out of the water.
- **Landing.** On ground contact, `impact = hypot(vy, 0.5 * horizontalSpeed)`.
  - `impact <= SAFE_IMPACT`: parked safely.
  - `SAFE_IMPACT < impact <= CRASH_IMPACT`: lose 1 HP, and park if any HP remain.
  - `impact > CRASH_IMPACT`: the lander explodes, whatever its HP.
- **No driving.** While parked, velocity is zero and movement keys do nothing except a short hint. Wind does not move a parked lander.
- **Hop.** A fresh `Space` press while parked lifts off at `HOP_SPEED` and costs `HOP_FUEL`. Holding `Space` at touchdown must **not** cause a hop, which is why the hop needs `thrustPressed` and not `thrust`. A hop needs fuel above 0. With less than `HOP_FUEL` it still happens and leaves fuel at 0, so the lander is never stuck without counting as stranded.
- **Out of fuel.** Thrusters stop. A lander in the air falls.
- **Slopes** do not tip the lander in v1. Its height is the ground height at its center.

### 5.3 Water and turbines

| Constant                      | Value                              |
| ----------------------------- | ---------------------------------- |
| `TURBINE_BURN`                | 6 units/s                          |
| `SOLAR_CHARGE`                | 1.5 units/s, only out of the water |
| `TURBINE_UP`, `TURBINE_ACCEL` | 14 and 20 m/s²                     |
| `WATER_DRAG`                  | 2 /s                               |
| `WATER_GRAVITY`               | 0.35 of gravity                    |

- `seaY = level.seaLevel * level.amp` is the liquid's height in metres. With `liquid: 'none'` there is no in-water state, and `seaLevel` only affects colors and site rules.
- The lander is **in water** when `y + 0.8 < seaY`. Turbines then replace the thrusters automatically and use the battery, not fuel. There is no mode key.
- Battery drains only while a turbine is in use (`Space` or movement). With an empty battery the lander sinks. Battery and laser never exceed the mission's effective maximum.
- In water there is no parked state and no wind. The lander can hover along the bottom and move, because turbines allow it.
- Hitting the lake bed with `-vy` above `SAFE_IMPACT` loses 1 HP. Impact on a lake bed never destroys the lander by itself, whatever the speed, but losing the last HP still does.
- Crossing the surface upward returns to thrusters, which use fuel.
- **No turbines available:** water gives no propulsion. The lander sinks, and on the bed the stranded timer starts. Verdania and the other tool-less levels have water as a real hazard until turbines are unlocked.
- The screen is tinted when `y + 1.5 < seaY`, and the engine glow turns blue.
- **Hazard liquids.** A level may declare `liquid: 'water' | 'acid' | 'lava'`. Acid doubles `TURBINE_BURN`. Lava destroys the lander on contact.

### 5.4 Minerals and tools

| Constant                                 | Value                                                    |
| ---------------------------------------- | -------------------------------------------------------- |
| `CONTACT_RADIUS`                         | 3 m, from the lander's center (height 0.9)               |
| `CRYSTAL_HEIGHT`                         | 1.2 m above the ground, for surface and underwater sites |
| `RADAR_RADIUS`, `RADAR_COOLDOWN`         | 50 m, 1.5 s                                              |
| `RADAR_STRONG_SIGNAL`                    | 100 m, kept apart from the frozen constants (D-44)       |
| `BEACON_TIME`                            | 6 s                                                      |
| `DIG_RATE`                               | 1.5 m/s                                                  |
| `CRATER_RADIUS`, `CRATER_MERGE_DISTANCE` | 6 m, 2.5 m                                               |
| `BURIED_DEPTH`                           | 3 m                                                      |
| `EXPOSE_MARGIN`                          | 0.5 m                                                    |

- **Surface mineral:** a visible crystal, collected by contact, in the air or parked.
- **Underwater mineral:** a crystal on a lake bed, collected by contact.
- **Buried mineral:** invisible and not on the compass until the radar finds it.
  - `Q` emits an expanding ring. Radar works anywhere on the planet and costs nothing. It does nothing in orbit.
  - Out of range, it reports only the approximate distance to the nearest buried mineral, rounded to 10 m. With no buried required mineral left, it reports "no signal".
  - In range, it marks the mineral `detected` (permanent for the mission), adds it to the compass and shows a beacon for `BEACON_TIME`.
  - The result of the last pulse stays in the HUD until the next pulse, as well as in a timed message. Module signals are in section 7.3.
- **Laser:** holding `E` while parked on land digs under the lander and spends laser charge.
  - A crater within `CRATER_MERGE_DISTANCE` deepens, otherwise a new one starts.
  - Crater shape: `depth * (1 - d² / r²)` inside radius `r`.
  - The lander follows the floor down. Craters have no maximum depth. If the floor drops below the liquid's level, the rules of that liquid apply, including lava.
  - A buried mineral is `exposed` when the ground above it falls to within `EXPOSE_MARGIN` of the mineral.
  - Only exposed minerals can be collected.
  - The laser needs no radar, but digging blind can waste the whole charge.
  - An empty laser with a required mineral still buried means the mission cannot be won. This is not an automatic failure: the HUD says so, and the player restarts or leaves, which ends in `ABORTED`.
- **Compass:** points at the nearest uncollected known mineral, with distance and type. When only undetected buried minerals remain, it shows "use radar". In `ESCAPE` it shows the metres left to climb.
- **Tools available in a mission:** `level.tools` plus tools the player has unlocked. A level that requires a tool always provides it.

### 5.5 Escape and mission end

- **Escape altitude** is `START_ALTITUDE`, the altitude where the descent began.
- The check is armed only after the lander has been at least `ESCAPE_ARM_MARGIN` (100 m) below that altitude. Without this, holding `Space` at the start of the descent would end the mission at once.
- Reaching the escape altitude while armed:
  - All required minerals on board: `COMPLETE`.
  - Any missing: `ABORTED`, shown as "Mission failed: early escape" with the counts.
- Climbing (`vy > 0`) within `ESCAPE_WARN_MARGIN` (200 m) of it, with the check armed and minerals missing, shows a warning with the metres left. The warning event repeats at most every `ESCAPE_WARN_INTERVAL` (0.5 s).
- Optional items are never needed for escape.

**Failure causes**

| Cause                                               | Result                   |
| --------------------------------------------------- | ------------------------ |
| HP reaches 0 from any damage                        | Explosion, then `FAILED` |
| Impact above `CRASH_IMPACT`                         | Explosion, then `FAILED` |
| Lava contact                                        | Explosion, then `FAILED` |
| Parked with 0 fuel for `STRANDED_TIMEOUT`           | `FAILED`, no explosion   |
| On a lake bed with 0 battery for `STRANDED_TIMEOUT` | `FAILED`, no explosion   |

The player has 3 HP by default.

### 5.6 Explosion

When destroyed, the lander's parts become debris with outward velocity and spin, under gravity on a planet and without it in orbit, resting on the ground where they land. A fireball of expanding, fading puffs, a bright light, a screen flash and a decaying camera shake play for 2.2 s, and then the failure screen shows.

Respect `prefers-reduced-motion` and the reduced-flash setting: no shake, softer flash.

### 5.7 Pause and controls

| Action                      | Keys                    | Notes                                                                                                |
| --------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| Move                        | `W A S D` or arrow keys | `W`/`S` mean up and down in orbit, and forward and back on the planet. `A`/`D` always mean sideways. |
| Thrust, brake, hop, swim up | `Space`                 |                                                                                                      |
| Boost                       | `Shift`                 | Orbit only.                                                                                          |
| Laser                       | `E` (hold)              | Parked only.                                                                                         |
| Radar                       | `Q`                     |                                                                                                      |
| Pause                       | `Esc`                   | Continue, Restart, Exit to missions. Exit saves nothing.                                             |
| Controls help               | `C`                     | Opens over a paused mission.                                                                         |
| Restart                     | `R`                     | Only on the failure and result screens. In a live mission it is ignored, to avoid accidents.         |

- Touch: on-screen pad, thrust, laser and radar buttons, shown only on touch devices. A pause button and, in orbit, a boost button complete them (D-31). Laser shows only when the mission has one, and radar only on the planet. Prompts name these buttons instead of keys.
- Losing window focus releases all keys and pauses the mission.

## 6. Levels

### 6.1 Level data

```ts
interface LevelConfig {
  id: number; // internal: order, persistence, never displayed
  slug: string; // i18n key: planet.info.<slug>.p1..p3
  name: string;
  designation: string; // cosmetic catalog code
  worldType: WorldType;
  distanceLy: number;
  massEarths: number;
  radius: number;
  gravity: number; // multiplier of BASE_GRAVITY
  wind: number;
  seaLevel: number; // normalized height. In metres, seaY = seaLevel * amp
  liquid: 'none' | 'water' | 'acid' | 'lava';
  amp: number;
  freq: number;
  seed: number;
  palette: [Hex, Hex, Hex, Hex, Hex, Hex]; // deep, shallow, sand, ground, rock, peak
  atmosphere: Hex;
  sky: { top: Hex; bottom: Hex };
  fuel: number;
  battery: number;
  laser: number; // seconds of charge
  tools: ToolId[];
  orbit: { duration: number; asteroids: number; pirates: number };
  landingDir: [number, number, number]; // baked
  siteRange: [number, number]; // metres from landing, default [40, 110]
  minerals: MineralSite[]; // baked: { id, type, x, z, mineralKind }
  items: ItemSite[]; // baked: { id, moduleId, type, x, z, requires: ToolId[] }
  parTime: number; // seconds
  music: TrackId; // see section 9.4
  recommended: ModuleId[];
}
```

Levels are data. Adding a planet means adding a config and its i18n text, with no engine changes.

**Fixed layouts.** Terrain, landing point, mineral sites and item sites are fixed per level, not random per run as in the POC. Layouts are learnable, the leaderboard stays fair, and solvability can be proven. `tools/bake-levels.ts` searches a seed's terrain for suitable sites and writes them into the config, and a test re-validates them (section 6.4).

Site rules, from the POC:

| Type          | Terrain condition         | Distance from landing |
| ------------- | ------------------------- | --------------------- |
| Surface       | `y > seaY + 3`            | Within `siteRange`    |
| Buried        | `y > seaY + 6`            | Within `siteRange`    |
| Underwater    | `seaY - 8 < y < seaY - 3` | Within `siteRange`    |
| Any two sites | At least 35 m apart       |                       |
| Landing point | `y > seaY + 1`            |                       |

Later levels may set a wider `siteRange`, since a wider range costs more fuel.

### 6.2 The 12 planets

Identity and physics come from the 2D game. Mineral counts are required minerals as surface / underwater / buried. Fuel values were calibrated with the reference pilot in Stage 5 (section 6.4). Battery, laser, wind and orbit values are the first-pass estimates until human playtests say otherwise.

| #   | Name      | Code   | World          | Dist. (ly) | Gravity | Minerals S/U/B | Tools           | Liquid | Wind | Fuel | Batt. | Laser (s) | Orbit (s / asteroids / pirates) |
| --- | --------- | ------ | -------------- | ---------- | ------- | -------------- | --------------- | ------ | ---- | ---- | ----- | --------- | ------------------------------- |
| 1   | Verdania  | XR-12d | Verdant 🌿     | 4.2        | 0.5     | 2/0/0          | None            | Water  | 2    | 60   | 0     | 0         | 30 / 25 / 1                     |
| 2   | Ferrum    | HX-88b | Volcanic 🌋    | 8.7        | 0.9     | 3/0/0          | None            | Lava   | 4    | 85   | 0     | 0         | 33 / 30 / 2                     |
| 3   | Glacius   | QN-04f | Frozen ❄️      | 15.3       | 1.3     | 3/1/1          | Turbines, laser | Water  | 6    | 130  | 100   | 6         | 35 / 32 / 2                     |
| 4   | Aridus    | VX-27c | Desert 🏜️      | 21.0       | 1.0     | 3/0/0          | None            | None   | 9    | 90   | 0     | 0         | 38 / 36 / 3                     |
| 5   | Caldera   | ZT-61k | Volcanic 🌋    | 27.4       | 1.1     | 3/0/0          | None            | Lava   | 5    | 85   | 0     | 0         | 40 / 40 / 3                     |
| 6   | Maris     | NR-15h | Oceanic 🌊     | 33.8       | 0.8     | 2/2/0          | Turbines        | Water  | 4    | 80   | 150   | 0         | 42 / 42 / 4                     |
| 7   | Cavus     | KY-33e | Barren 🌑      | 41.2       | 1.2     | 3/0/1          | Laser           | None   | 0    | 105  | 0     | 6         | 44 / 45 / 4                     |
| 8   | Toxina    | PL-70g | Toxic ☣️       | 48.6       | 1.0     | 3/1/0          | Turbines        | Acid   | 5    | 90   | 100   | 0         | 46 / 48 / 5                     |
| 9   | Crystalis | SD-09j | Crystalline 💎 | 55.1       | 1.3     | 2/1/1          | Turbines, laser | Water  | 6    | 135  | 100   | 6         | 48 / 50 / 5                     |
| 10  | Procella  | TV-42c | Storm 🌩️       | 63.7       | 1.5     | 4/0/0          | None            | None   | 14   | 120  | 0     | 0         | 50 / 52 / 6                     |
| 11  | Ferrox    | MB-56b | Metallic ⚙️    | 72.3       | 1.3     | 2/2/1          | Turbines, laser | Water  | 6    | 100  | 130   | 6         | 52 / 55 / 7                     |
| 12  | Terminus  | WQ-19m | Frozen ❄️      | 88.9       | 1.6     | 2/2/2          | Turbines, laser | Water  | 9    | 165  | 140   | 9         | 55 / 60 / 8                     |

Fuel started from the formula `1.2 * (20 + 25g + n(5 + 5g))`, rounded to 5, with `g` the gravity and `n` the number of minerals, and was then set from the pilot's measured use. On a planet whose tools are unlocked but not listed, the mission gets `UNLOCKED_BATTERY` = 60 and `UNLOCKED_LASER` = 6 s.

The emoji in the World column are data only. They stay in `WORLD_ICONS` and in the views, and the screens draw a planet orb from `worldType` instead (section 11.1, D-40).

`massEarths`, `sky` (`skyColorTop` and `skyColorBottom`) and lore come from the 2D game's level files and i18n (section 16).

`radius`, `amp`, `freq`, `seaLevel`, `seed`, `palette` and `atmosphere` are first proposed in Stage 3, within the POC's ranges (radius 800 to 1200, amp 35 to 60, freq 1.0 to 2.5, seaLevel -0.25 to 0.12), and checked visually by the owner. `parTime` is set in Stage 5.

### 6.3 Level lore

The dossier has three paragraphs per planet: the world's defining feature, the engineering challenge, and why the mission targets it. Each mission also has a one-line briefing tip that points to its main challenge.

Port the 12 planets' text from the 2D game in both languages, and **rewrite every mention of "rover" as "lander", along with any wheel or ground-driving reference**.

### 6.4 Balance and solvability

`tools/reference-pilot.ts` is a scripted pilot, ported from the POC's test bot, that plays through `step()` with no loadout. It holds full thrust on the escape, so it is deliberately not optimal.

Each must hold for all 12 levels, in CI:

- It completes the level on 20 of 20 orbit seeds, with god mode on in orbit so that only the planet is tested.
- It finishes with at least 5% fuel on every level, and at most 60% on levels 3 and later.
- Every required mineral is reachable with the level's own tools.
- Every item whose `requires` is empty is reachable with no modules.
- Laser charge is at least 2 times the digging time for all buried minerals of the level.
- Every item with a `requires` is reachable once its tools are unlocked.
- `parTime` is at or above the pilot's time, and at most 1.5 times it. It is set to about 1.3 times.

**Results of the Stage 5 calibration** (reference pilot, no modules, 20 orbit seeds):

| #   | Level     | Fuel | Fuel left | Pilot time | Par   | Fuel used with all items |
| --- | --------- | ---- | --------- | ---------- | ----- | ------------------------ |
| 1   | Verdania  | 60   | 42%       | 106 s      | 140 s | 48                       |
| 2   | Ferrum    | 85   | 32%       | 117 s      | 150 s | 64                       |
| 3   | Glacius   | 130  | 35%       | 132 s      | 175 s | 96                       |
| 4   | Aridus    | 90   | 32%       | 121 s      | 155 s | 78                       |
| 5   | Caldera   | 85   | 32%       | 114 s      | 150 s | 71                       |
| 6   | Maris     | 80   | 27%       | 135 s      | 175 s | 61                       |
| 7   | Cavus     | 105  | 29%       | 136 s      | 180 s | 87                       |
| 8   | Toxina    | 90   | 27%       | 139 s      | 180 s | 80                       |
| 9   | Crystalis | 135  | 32%       | 146 s      | 190 s | 122                      |
| 10  | Procella  | 120  | 22%       | 141 s      | 185 s | 102                      |
| 11  | Ferrox    | 100  | 24%       | 151 s      | 195 s | 85                       |
| 12  | Terminus  | 165  | 17%       | 186 s      | 240 s | 137                      |

The planet part of a mission does not depend on the orbit seed, so all 20 seeds give the same fuel and time. The fuel left falls from about 40% to 17% across the campaign, and every level leaves room for its optional items. In orbit, a pilot that does nothing dies on most runs from level 4 on, and a simple dodging pilot survives all 12 levels with at most 1 hit, so the orbit values stay as they were. The pilot uses little battery because it sinks instead of swimming, so battery values wait for human playtests.

Calibration note from the POC: raising the escape altitude from 250 m to 700 m made Icy (gravity 1.8) unwinnable until the burn rate was lowered. Any change to gravity, escape altitude or burn rate must re-run this suite.

## 7. Progression and meta-game

### 7.1 Unlocking

- Level 1 is always unlocked. Level N+1 unlocks when level N is completed for the first time.
- Completed levels can be replayed at any time.
- Completing a level with tools in `level.tools` unlocks those tools everywhere.
- Completing level 12 for the first time shows a congratulations screen, and its button leads into the ending (section 8.1).

### 7.2 Level selector

Each card shows a planet orb, designation, name, distance, gravity, stars, best score and best time, or a lock when locked. A card is in one of three states: completed, current (the first unlocked planet with no completion, highlighted), or locked (dashed, with a lock). When the whole campaign is complete, no card is current. It also has:

- **Play** (only when unlocked), which opens the briefing.
- **Info** (always, even when locked), which opens the dossier: orb, code, name, distance, mass, gravity, lore. Unlocked levels also show minerals found, items found as `n / total`, and best results.

The numeric `id` is never displayed. A card shows a marker when the level still holds an unclaimed item, or a "new tool can reach something here" hint once a required tool has been unlocked. It does not reveal which item.

Above the cards, a campaign summary shows planets completed and stars earned, for example "5 of 12 planets completed · 11 of 36 stars". Beside it, a route strip names the 12 planets in order, with those completed, the current one and the rest. The route is an `ol` with an `aria-label`, its current step has `aria-current="step"`, it shows names and never numbers, and it is replaced by a progress bar below 900 px. "Replay intro" sits at the end of the page, and beside it "Replay ending" once level 12 has been completed. The look is in section 11.1.

### 7.3 Modules

Modules are permanent and are found as optional glowing items placed in levels.

- Items are collected by contact, like minerals. Buried items follow the same rules as buried minerals: only an exposed item can be collected.
- Items never appear on the compass, and "use radar" and the distance report consider only required minerals. A radar pulse does show a beacon on any item in range, buried or not.
- **Module signal.** A radar pulse also reads the nearest uncollected item that is not located yet (D-44):

  | Distance to the item                                  | Reading | What the player learns                           |
  | ----------------------------------------------------- | ------- | ------------------------------------------------ |
  | `RADAR_STRONG_SIGNAL` or more                         | Weak    | Something is out there. No distance or direction |
  | Under `RADAR_STRONG_SIGNAL`, outside the radar radius | Strong  | It is closer. No distance or direction           |
  | Inside the radar radius                               | Located | Beacon, distance, direction and site type        |
  - A located item stays located for the whole mission. Its reading is separate from the compass and follows the lander. With several located items it shows the nearest.
  - The reading says when a located item needs a tool the mission does not have. Parked over a located buried item, the prompt says to dig or that a tool is missing.
  - The timed message follows this order, so that it never contradicts what the screen shows: mineral found, item located, distance to a buried mineral, strong signal, weak signal, no signal.

- **Signal status.** The planet HUD always says one of these: no signals on this planet (the level has no items), module already recovered (all of the level's items are in storage), unknown signal (with the last reading, if any), or the located item. With every remaining item in cargo it shows only the cargo line.
- When the last required mineral is collected with an item left on the planet, a timed message says so, and the player chooses whether to look for it or escape.
- `applyLoadout` ignores a battery or laser module when its tool is not available in that mission. The briefing shows it as having no effect here.

| ID             | Name                  | Effect                                                                                                              | Family  |
| -------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- | ------- |
| `fuel_tank_1`  | Aux Fuel Tank Mk I    | +15 fuel                                                                                                            | Fuel    |
| `fuel_tank_2`  | Aux Fuel Tank Mk II   | +25 fuel                                                                                                            | Fuel    |
| `battery_1`    | Battery Cell Mk I     | +40 battery                                                                                                         | Battery |
| `battery_2`    | Battery Cell Mk II    | +60 battery                                                                                                         | Battery |
| `laser_cap`    | Laser Capacitor       | +3 s laser                                                                                                          | Laser   |
| `radar_array`  | Radar Array           | Radar radius 50 to 90 m, and an out-of-range pulse also shows the direction, for buried minerals and module signals | Radar   |
| `prospector`   | Prospector Scanner    | All minerals on the compass from the start, buried ones included                                                    | Radar   |
| `hull_plating` | Hull Plating          | +1 HP                                                                                                               | Hull    |
| `shield_1`     | Asteroid Shield       | Absorbs 1 orbit collision per mission                                                                               | Shield  |
| `shield_2`     | Asteroid Shield Mk II | Absorbs 2 orbit collisions per mission                                                                              | Shield  |
| `gyro`         | Gyro Stabilizer       | Wind force x 0.5                                                                                                    | Flight  |
| `shocks`       | Shock Absorbers       | `SAFE_IMPACT` 10 to 14, `CRASH_IMPACT` 30 to 36                                                                     | Flight  |

Item placement:

| Level       | Item           | Requires | Placement idea             | Recommended modules for the level   |
| ----------- | -------------- | -------- | -------------------------- | ----------------------------------- |
| 1 Verdania  | `fuel_tank_1`  | None     | Far from the landing point | None                                |
| 1 Verdania  | `laser_cap`    | Laser    | Buried                     | None                                |
| 2 Ferrum    | `hull_plating` | None     | Narrow ledge beside lava   | None                                |
| 3 Glacius   | `battery_1`    | Turbines | Deep lake                  | `fuel_tank_1`                       |
| 4 Aridus    | `radar_array`  | Laser    | Buried under dunes         | `gyro` once owned                   |
| 5 Caldera   | `shocks`       | None     | High crater rim            | `hull_plating`                      |
| 6 Maris     | `fuel_tank_2`  | Turbines | Far lake bed               | `battery_1`                         |
| 7 Cavus     | `shield_1`     | Laser    | Buried                     | `radar_array`, `laser_cap`          |
| 8 Toxina    | `battery_2`    | Turbines | Acid lake                  | `battery_1`                         |
| 9 Crystalis | `gyro`         | None     | High ridge                 | `fuel_tank_2`                       |
| 10 Procella | `shield_2`     | None     | Far, in strong wind        | `gyro`                              |
| 11 Ferrox   | `prospector`   | Laser    | Buried, deep in the level  | `fuel_tank_2`, `battery_2`          |
| 12 Terminus | None           |          |                            | `prospector`, `fuel_tank_2`, `gyro` |

Verdania's `laser_cap` is the model for "going back pays off": a first-time player cannot reach it, and after Glacius they can.

### 7.4 Cargo and the commit rule

This rule is central, so it is stated exactly:

1. Collecting a mineral or item adds it to **cargo**, shown in the HUD as unconfirmed.
2. A mission that reaches `COMPLETE` commits all cargo to storage, along with score, stars, unlocks and achievements. This also applies to replays.
3. A mission ending in `FAILED`, `ABORTED`, Restart or Exit commits nothing.
4. Closing or reloading the page during a mission commits nothing.
5. An item already in storage does not appear again in its level.
6. Required minerals appear on every run. Their storage count adds up with each completed run.

The commit is one atomic write, so a save is never left half-applied.

### 7.5 Storage screen

Available from the level selector, with two tabs:

- **Minerals.** One entry per kind (section 7.10), with its 3D model, name, lore line, planet and total recovered. Unknown minerals show as silhouettes. Minerals have no use beyond being required to complete a level, and the count is only a record (D-06).
- **Modules.** Every module, as a silhouette until found, with its family's icon (a generic chip while unknown), its effect, the planet where it was found and its equipped state.

### 7.6 Briefing and loadout

The step before each mission shows:

- The planet name and the one-line tip.
- Required minerals by type.
- Resources: fuel, battery, laser and HP, with the loadout already applied.
- Three loadout slots filled from owned modules, with recommended modules marked.
- Launch and Back buttons.

The last loadout is remembered. The loadout cannot change once a mission starts. `applyLoadout(level, modules, unlockedTools, constants)` is a pure function in `meta` that returns the `MissionParams` for `createMission`, and modules of the same family stack (D-03). With no modules owned, the loadout section explains what modules are and that they are optional.

### 7.7 Score and stars

Computed by a pure function, only on `COMPLETE`:

```
score = 1000
      + 150 * requiredMinerals
      + 200 * itemsInCargo
      + 5   * fuelLeftPercent          // 0 to 100, of the mission's effective maximum
      + 200 * hpLeft
      + 5   * max(0, parTime - time)   // seconds
```

Round down to an integer. Mission time runs from the start of `ORBIT` to escape, without pauses. The launch does not count, so a restart's shorter launch gives no advantage (D-45).

**Example:** Verdania with 2 minerals, 1 item, 40% fuel, 3 HP, finished in 150 s with a par of 180 s: `1000 + 300 + 200 + 200 + 600 + 150 = 2450`.

**Stars:**

- ★ Completed.
- ★★ Completed at or under par time.
- ★★★ Completed at or under par time with no HP lost.

The weights live in `content/scoring.ts` (D-26). The rows of the result screen add up to the total: the rounding down falls on the time row.

### 7.8 Leaderboard

Stored in `localStorage` with the rest of the progress, with no backend:

- **By level:** best score, best time and stars, per level. Each updates only when beaten, and they can come from different runs.
- **Top runs:** the 10 best runs overall: score, planet, time, date, player name.
- **Campaign total:** the sum of best scores per level.
- The player name is a setting, 1 to 16 characters, default "Explorer".

Failed runs are never recorded. Progress and scores belong to one browser, and clearing its data erases them (D-05).

### 7.9 Achievements

Evaluated by a pure function on game events and saved state. Evaluated at commit unless noted, so failed runs do not count except where stated. Unlocking shows a toast. Hidden ones show as "???" until earned. The thresholds live in `content/achievements.ts` (D-26).

How the conditions read: a collision on `dodger` includes one that a shield absorbed. A hop on `hopper` is any lift-off from the ground. "Only one place" on `one_shot` means the mission has one crater when the mineral is exposed, so digging on after that does not lose it, and neither does digging twice close enough for the craters to merge. `no_modules` reads the loadout saved on Launch.

Each achievement has a tier, shown on its shield (section 11.1). Tiers are decoration: they change no rule and no score.

| ID             | Name                       | Tier   | Condition                                                            |
| -------------- | -------------------------- | ------ | -------------------------------------------------------------------- |
| `first_steps`  | First Steps                | Bronze | Complete level 1                                                     |
| `feather`      | Feather Touch              | Silver | Land with impact under 2 m/s                                         |
| `no_scratch`   | Not a Scratch              | Silver | Complete a level with no HP lost                                     |
| `three_stars`  | Top of the Class           | Silver | Get 3 stars on any level                                             |
| `all_stars`    | Star Chart                 | Gold   | Get 3 stars on all 12 levels                                         |
| `fumes`        | Running on Fumes           | Silver | Complete a level with under 3% fuel                                  |
| `prospector_a` | Prospector                 | Bronze | Expose a buried mineral                                              |
| `one_shot`     | One Shot                   | Silver | Expose a buried mineral having dug in only one place in that mission |
| `diver`        | Deep Diver                 | Bronze | Collect an underwater mineral                                        |
| `dodger`       | Dodger                     | Silver | Finish orbit with no collision on level 6 or later                   |
| `boost`        | Pedal Down                 | Bronze | Finish orbit holding boost for at least 80% of it                    |
| `collector`    | Collector                  | Silver | Own 6 modules                                                        |
| `full_bay`     | Full Bay                   | Gold   | Own all 12 modules                                                   |
| `returning`    | Worth the Trip             | Bronze | Commit an item on a level already completed before                   |
| `no_modules`   | Bare Bones                 | Gold   | Complete level 6 or later with an empty loadout                      |
| `hopper`       | Frog (hidden)              | Bronze | Make 20 hops in one mission and complete it                          |
| `boom`         | Rapid Disassembly (hidden) | Bronze | Explode 10 times. Counted across failed runs.                        |
| `last_world`   | Before It's Too Late       | Gold   | Complete level 12                                                    |

### 7.10 Mineral catalog

Each planet has its own mineral kind, with a distinct shape **and** color, so a kind can be recognized without relying on color alone. All are built in code from primitives, with an emissive glow. Colors and names are first-pass and can be tuned in Stage 4.

| Planet    | Kind         | i18n name  | Shape                                 | Color                   |
| --------- | ------------ | ---------- | ------------------------------------- | ----------------------- |
| Verdania  | `verdanite`  | Verdanite  | Cluster of tall hexagonal prisms      | Green `#4DE07A`         |
| Ferrum    | `ferrumite`  | Ferrumite  | Stacked rough cubes                   | Rust `#D9682B`          |
| Glacius   | `cryolite`   | Cryolite   | Single sharp, stretched octahedron    | Ice blue `#9BE4FF`      |
| Aridus    | `aridite`    | Aridite    | Fanned flat discs, like a desert rose | Sand `#E8C468`          |
| Caldera   | `pyrolite`   | Pyrolite   | Jagged tetrahedral spikes             | Red `#FF3B2F`           |
| Maris     | `marisite`   | Marisite   | Cluster of smooth pearls              | Teal `#2FD6C3`          |
| Cavus     | `cavusite`   | Cavusite   | Dodecahedron geode, cracked open      | Violet gray `#9A8FB5`   |
| Toxina    | `toxinite`   | Toxinite   | Twisted thorns                        | Acid yellow `#C6F135`   |
| Crystalis | `prismatite` | Prismatite | Fan of long thin prisms               | Magenta `#F04FD0`       |
| Procella  | `stormite`   | Stormite   | Forked shards, like a lightning bolt  | Electric blue `#3F7BFF` |
| Ferrox    | `ferroxite`  | Ferroxite  | Interlocked metal rings               | Gold `#D9B23A`          |
| Terminus  | `terminite`  | Terminite  | Large faceted icosahedron             | Pale white `#F3F0FF`    |

A level's minerals are all of its planet's kind. The surface, underwater and buried placements change where it is, not what it is.

## 8. Story intro

The story plays as a 3D cinematic made from the game's own models (D-47). The SVG scenes ported from the 2D game stay only as its fallback: they show under `prefers-reduced-motion`, and if the 3D drawing is off or cannot be built. While the 3D code loads the player sees a dark picture, never the SVG scenes (D-49). Central Command narrates the story (D-49).

**Behavior**

- Overlay shown before the level selector on first visit, with the selector already rendered beneath.
- Start screen: title, a **Begin** button with keyboard focus, and a **Skip** button in the corner.
- Begin writes `introSeen` and starts the story and music. Music needs that click because browsers block autoplay with sound.
- Skip dismisses the intro without writing `introSeen`, so it shows again next visit.
- **Replay intro** in the top navigation, visible only outside a mission.
- Mute toggle in the corner during the story.

**Story**, 6 paragraphs, each 9 s by default, auto-advancing. `INTRO_PARAGRAPH_DURATION` is tunable.

| #   | English                                                                                                                                                                                                                                                | Spanish                                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | In a distant future, technology has transformed human life beyond measure. We have colonized other planets and moons across the solar system, spreading our civilization far beyond Earth.                                                             | Hay en el futuro una época en que los avances tecnológicos han mejorado la vida de la humanidad de forma extraordinaria: hemos colonizado otros planetas y lunas del sistema solar, expandiendo nuestra civilización más allá de la Tierra.                                 |
| 2   | But such prosperity gave way to an age of relentless consumption. Fuel ran dry, even the most basic goods grew scarce, and war broke out over what little remained. An endless crisis.                                                                 | Pero esa bonanza trajo consigo una era de consumo voraz. Los combustibles se agotaron, escasearon los bienes más básicos y estallaron los conflictos por controlar lo poco que quedaba. Una crisis sin fin.                                                                 |
| 3   | It was then that a noble calling was born: the space explorer.                                                                                                                                                                                         | Fue entonces cuando surgió un noble oficio: el del explorador espacial.                                                                                                                                                                                                     |
| 4   | Explorers travel in cutting-edge ships toward distant, untouched worlds. To endure voyages that last years, they slumber in deep-sleep chambers that spare them the journey — at the cost of their own lifespan. Yet the reward they chase is immense. | Los exploradores viajan en naves de última generación hacia planetas lejanos y jamás pisados. Para soportar travesías de años, duermen en cámaras de sueño profundo que les ahorran el viaje… al precio de acortarles la vida. Pero la recompensa que persiguen es inmensa. |
| 5   | On those worlds they may find minerals once thought only theoretical, capable of generating energy with unmatched efficiency.                                                                                                                          | En esos mundos podrían hallar minerales que hasta hoy solo existían en la teoría, capaces de generar energía con una eficacia sin precedentes.                                                                                                                              |
| 6   | Now you are one of them. Humanity places its future in your hands, and awaits your return… before it is too late.                                                                                                                                      | Ahora tú eres uno de ellos. La humanidad confía su futuro a tus manos y espera tu regreso… antes de que sea demasiado tarde.                                                                                                                                                |

**Scenes**, a data-driven timeline where the active scene is the last whose `startParagraph` is at or below the current paragraph. Scene changes cross-fade over 900 ms.

| Key         | Starts at    | Content                                                                                                         |
| ----------- | ------------ | --------------------------------------------------------------------------------------------------------------- |
| `space`     | Start screen | Cosmos: planets with relief, twinkling stars in two parallax layers                                             |
| `city`      | Paragraph 1  | City skyline, dusk to night. Windows vary per building and flicker before going dark, showing the energy crisis |
| `departure` | Paragraph 3  | The ship leaves Earth, slow and one-directional. No exhaust flame                                               |
| `approach`  | Paragraph 5  | The ship nears a new world                                                                                      |

**3D shots.** Each paragraph has one shot, and the scene keys above stay the story's timeline.

| Shot              | When         | Content                                                                        |
| ----------------- | ------------ | ------------------------------------------------------------------------------ |
| `intro-title`     | Start screen | Verdania turning against the stars                                             |
| `intro-city`      | Paragraph 1  | The camera comes down over a 3D city at dusk, with its windows lit             |
| `intro-blackout`  | Paragraph 2  | The same city as its windows flicker and go dark, block by block               |
| `intro-departure` | Paragraph 3  | The mothership leaves Earth behind. No exhaust flame                           |
| `intro-sleep`     | Paragraph 4  | An explorer asleep in a deep-sleep chamber, with the stars going past a window |
| `intro-mineral`   | Paragraph 5  | A mineral of the game, turning close to the camera, with a planet behind       |
| `intro-arrival`   | Paragraph 6  | Orbit of Verdania: the bay door opens and the lander flies out                 |

**Motion and text**

- Paragraph entrances cycle bottom, right, center, top, left with a soft ease-out over 1.3 s.
- Each paragraph shows in the same box as the transmission of the ending (section 8.1), under the sender "Transmission · Central Command" (Spanish: "Transmisión · Comando Central"). The whole paragraph shows at once, without typing out, because it has only 9 s to be read.
- The text stays light on the box's dark background, so it is readable over any art and in both themes.
- Stars come from a deterministic hash, with no lattice pattern.
- Ship animations are long and linear so they never appear to stop.
- Exit has two stages over 1200 ms: the paragraph fades out, then the overlay dissolves to reveal the selector, and the music fades out with it.
- Under `prefers-reduced-motion`, decorative motion is disabled and the text simply appears.
- A missing audio file or rejected `play()` is ignored, and the intro still works.

**Audio:** `frontend/public/audio/intro.mp3`, "Musical Atmo Sound" by Alien_I_Trust / Dimension X, Pixabay Content License, id 240618. Keep a `frontend/public/audio/CREDITS.md`, as the 2D game does.

The timing and the timeline live in `content/intro.ts`, and the shots in `content/cinematics.ts`. Following section 3.7, `intro/` only draws: the timers and the audio live in `app/`. The 3D drawing lives in `render/cinematics/`, and `app` passes it to `intro` and `ui` as a prop, loaded on demand as the mission is (spec 10.1).

### 8.1 The ending

The first completion of level 12 looks like the end of the game: a montage, music that resolves and the credits. Only then does the story suddenly go on (D-48, D-50, D-51).

1. **The false ending.** Five shots over the `farewell` track, each one coming out of black and ending in it.
2. **The credits.** Over black, the credits rise slowly from the bottom of the screen for `OUTRO_CREDITS_MS`, 30 s. The `farewell` track goes on under them and fades out with the pause.
3. **The pause.** `OUTRO_PAUSE_MS`, 3 s, of black and silence.
4. **The transmission.** Suddenly the radio sounds and the first line types out over black. Then the ship fades in, alone, with its bay closed and its signal red. The `outro` track starts with the second line, low and tense, and grows until the wormhole.
5. **The last shot.** The ship enters the wormhole and disappears, with no text, and the overlay dissolves to the selector.

**The false ending**

| #   | Shot                                                                                                            | Duration | Text in the box      |
| --- | --------------------------------------------------------------------------------------------------------------- | -------- | -------------------- |
| 1   | `outro-approach`: the lander nears the waiting mothership above Terminus, and the signal turns green            | 14 s     | The congratulations  |
| 2   | `outro-earth`: Earth from space. On its night side, the lights of its cities come on one by one                 | 8 s      |                      |
| 3   | `outro-near`: the lander arrives in front of the bay, and its door opens                                        | 7 s      |                      |
| 4   | `outro-relight`: the city of the intro, whose windows light up again block by block as the camera rises over it | 9 s      | The line of the city |
| 5   | `outro-dock`: the lander enters the bay and the door closes                                                     | 8 s      |                      |

- The congratulations come from Central Command, in the box of the transmission: the title, one line and **Back to missions**. English: "Mission accomplished, explorer. Thanks to your effort, it was not too late for civilization. Now, come back to Earth." Spanish: "Misión cumplida, explorador. Gracias a tu esfuerzo no ha sido demasiado tarde para la civilización. Ahora, regresa a la Tierra."
- After `OUTRO_CONGRATULATIONS_MS`, the length of shot 1, the box goes away and the montage goes on over the selector, as the intro does.
- The line of the city shows in the same box, without the title or the button. English: "Far behind you, one by one, the windows of the city light up again." Spanish: "Muy lejos, una a una, las ventanas de la ciudad vuelven a encenderse."
- **Back to missions** goes straight to the credits. It never skips the credits or what follows them, so that no player misses the surprise.

**The credits**, in this order. Each label comes from i18n, and the names of the stack do not change with the language.

| Label                                                                                                                    | Value                                                                |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| The game's title                                                                                                         |                                                                      |
| Created by / Creado por                                                                                                  | The author                                                           |
| Website / Sitio web                                                                                                      | The site                                                             |
| Source code / Código fuente                                                                                              | The repository                                                       |
| Made with / Hecho con                                                                                                    | TypeScript · React · Three.js · Vite · i18next · simplex-noise · Zod |
| Tested with / Probado con                                                                                                | Vitest · Testing Library · Playwright · Cucumber                     |
| Hosted with / Alojado con                                                                                                | AWS CDK · S3 · CloudFront                                            |
| Music of the intro / Música de la intro                                                                                  | "Musical Atmo Sound", Alien_I_Trust / Dimension X (Pixabay)          |
| The rest of the music and the sounds are generated by code. / El resto de la música y los sonidos se generan con código. |                                                                      |
| Thanks for playing / Gracias por jugar                                                                                   |                                                                      |

- The author, the site and the repository come from the build's settings, `VITE_CREDITS_AUTHOR`, `VITE_CREDITS_SITE_URL` and `VITE_CREDITS_REPO_URL` in `frontend/.env`, because no name, domain or address goes in source (D-15). A value that is missing or blank leaves its line out. The workflow passes them from the repository variables `CREDITS_AUTHOR`, `CREDITS_SITE_URL` and `CREDITS_REPO_URL`.
- The credits are text only, with no links.

**The transmission**

| #   | Shot                                                                                          | Duration | English                                                                                               | Spanish                                                                                                            |
| --- | --------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | `outro-wait`: black for `OUTRO_WAIT_BLACK_MS`, 2.5 s, and then the ship alone, its signal red | 6 s      | Wait… new information is coming in.                                                                   | Espera… está llegando nueva información.                                                                           |
| 2   | `outro-wormhole`: the wormhole opens beside the ship                                          | 11 s     | We have detected a wormhole near your position. It leads to a region of the galaxy even farther away. | Hemos detectado, cerca de tu posición, un agujero de gusano que conduce a una región aún más lejana de la galaxia. |
| 3   | `outro-beyond`: an unknown planet, asteroids and pirates                                      | 11 s     | New planets to explore, new dangers, but also new chances to save the future of Earth.                | Nuevos planetas por explorar, nuevos peligros, pero también nuevas oportunidades de salvar el futuro de la Tierra. |
| 4   | `outro-ready`: the camera passes along the ship, with the open wormhole waiting ahead         | 11 s     | For what you have achieved, you are reassigned. Once again we trust you with the future of everyone.  | Por tus logros, quedas reasignado. Te confiamos de nuevo el futuro de todos.                                       |
| 5   | `outro-turn`: the ship turns toward the wormhole                                              | 7 s      | There is still time…                                                                                  | Aún hay tiempo…                                                                                                    |
| —   | `outro-entry`: the ship stretches into the wormhole and disappears                            | 11 s     |                                                                                                       |                                                                                                                    |

**Behavior**

- The ending is an overlay with a **Skip** button, and `Esc` skips too. Skipping ends in the selector. The first time, Skip only appears with the first line of the transmission. Replay ending has it from the start, because the player already knows the surprise.
- Music: `farewell` from the congratulations through the credits, silence through the pause and the first line, and `outro` from the second line until the selector. The first line opens with the `transmission` cue, and the wormhole's entry has the `wormhole` cue.
- The clock of the false ending starts once the 3D picture is ready, so that the lander's approach is not lost to the load.
- Lines type out at `OUTRO_TYPE_MS_PER_CHARACTER`. Assistive technology gets each whole line in a live region, and under `prefers-reduced-motion` the text simply appears.
- Under `prefers-reduced-motion` each shot is one still picture, and the credits stand still and whole in the middle of the screen. If the 3D drawing is off or cannot be built, the shots play over the cosmos of the intro. The reduced flash setting removes the flash of the entry.
- **Replay ending**, in the selector, is available once level 12 has been completed. It plays the whole ending. Over shot 1 the box holds the line of the congratulations, without the title or the button.
- Under `--mode e2e` the 3D drawing stays off unless a scenario asks for it through `window.__e2eCinematics`, because drawing every frame of a controlled clock would make the earlier scenarios crawl (D-47).

In development, `/?cinematic=intro` opens the intro and `/?cinematic=outro` opens the congratulations screen, without having to finish the game.

## 9. Art, rendering and audio

### 9.1 Look

Stylized and code-generated, with no external 3D models or textures. The POC's smooth style is the baseline, because flat shading on large surfaces made the triangles obvious.

- **Planets and terrain:** smooth shading, shared vertices, smooth height-to-color ramps (`ramp` below).
- **Asteroids:** smooth, lumpy, darker in hollows.
- **Lander, mothership, pirates:** low-poly, flat-shaded hard surfaces. The lander is a four-legged descent vehicle inspired by Soviet lunar landers: splayed legs with footpads, a gold descent stage over spherical tanks, a cabin ringed by upright tanks, a solar panel, a dish, a ladder and a main engine.
- **Thrust feedback:** a flame under the engine while firing, orange for thrusters and blue for turbines, longer under boost, with a matching light.
- **Minerals:** glowing and slowly rotating, with the shape and color of their kind (section 7.10). Optional items use one shared, clearly different look, so they are never mistaken for a required mineral.
- **Mothership:** seen in a mission only from inside its bay (section 5.1): dark ribbed walls, lit strips, a cradle, a sliding door and a three-light signal above it. Its light comes from emissive materials, because adding a light would recompile the others (section 10.1). The cinematics draw its outside: the rounded silhouette of the intro's art, low-poly, with the bay as a hangar on one side, so that the lander flies into the same bay the missions start from.
- **Each world:** its own light color and its own particles in the air near the surface (pollen, ash, snow, dust and so on). With `prefers-reduced-motion`, the particles stay still.

### 9.2 Planet generation

- `height(direction)` is deterministic and seeded per planet: 6 octaves of fBm simplex noise, gain 0.5, lacunarity 2, result scaled by 1.6.
- **Orbital view:** icosphere at `PLANET_DETAIL` 100 (about 204,000 triangles) with merged vertices, a translucent ocean sphere at sea level, and an additive fresnel atmosphere shell.
- **Color ramp**, with `s` the sea level: deep `s - 0.25`, shallow `s - 0.03`, sand `s + 0.015`, ground `s + 0.08` to `s + 0.28`, rock `s + 0.42`, peak `s + 0.56`, linearly interpolated.
- **Local terrain patch:** about 400 m wide and 180 x 180 vertices, centered near the lander, sampling the same `height()` with added detail noise: `n(x * 0.02, z * 0.02) * 5 + n(x * 0.08, z * 0.08) * 1.2`. World position maps to a direction through the tangent frame of the landing point.
- Craters are part of `groundY()`, so they survive patch regeneration.

### 9.3 Phase blending

The change from planet to surface must not read as a cut:

- The terrain patch appears at 320 m altitude and fades in over 2 s.
- RGBA vertex colors fade the patch out toward its edge, so it melts into the sphere. The sphere sinks 15 m under it so it cannot poke through.
- The water plane uses the same edge fade.
- Render order: sphere and ocean, terrain, water, then overlays (ring, shadow, beacon, fireball). Terrain and water are both transparent, so this order must be set explicitly.
- Sky color, fog distance and star opacity follow altitude continuously. Fog: near 60 to 2500, far 170 to 8000, as altitude rises from 100 m to the escape altitude.
- Camera: top-down when high and chase view when low, blending between 80 m and 12 m of altitude, both on the way down and on the way up. Near the ground, the camera rises as needed so no hill hides the lander.
- A landing-spot shadow disc shows under the lander while airborne.

### 9.4 Music and sound

Audio lives in the `app` layer. A pure function, `cuesFor(events, state)`, turns game events and state into sound cues, so the mapping is tested without a browser. The launch has no events, so `launchCues` reads its steps from the phase time. A small audio director plays those cues with Web Audio.

**Music.** Every level names a track, and tracks may be shared between levels. The full 12 do not need unique tracks, but at least 5 different ones must be used, so that the campaign audibly changes.

| Track       | Mood                  | Levels                            |
| ----------- | --------------------- | --------------------------------- |
| `menu`      | Calm, wide, hopeful   | Level selector and other menus    |
| `discovery` | Curious, light        | 1 Verdania, 6 Maris               |
| `heat`      | Tense, low percussion | 2 Ferrum, 5 Caldera               |
| `ice`       | Sparse, glassy, cold  | 3 Glacius, 12 Terminus            |
| `dust`      | Dry, slow, windy      | 4 Aridus, 7 Cavus                 |
| `hazard`    | Uneasy, pulsing       | 8 Toxina, 11 Ferrox               |
| `wonder`    | Strange, shimmering   | 9 Crystalis                       |
| `storm`     | Fast, driving         | 10 Procella                       |
| `farewell`  | Warm, resolved        | The false ending and the credits  |
| `outro`     | Tense, then rising    | The transmission and the wormhole |

- A level's track starts at Launch and loops through the whole mission, including orbit. Tracks crossfade over about 1 s when screens change.
- The intro keeps its own track (section 8). The ending has `farewell` and then `outro`, with silence between them (section 8.1). `outro` grows over its first bars, one layer at a time, so that it lasts the whole transmission before it loops. When the intro or the ending ends, the `menu` track fades in.
- Short stings play on Mission Complete and on failure, replacing the track.

**Sound effects**

| Event or state                              | Sound                                                                                                                   | Type     |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------- |
| Orbit collision                             | Metallic crash, varied by obstacle                                                                                      | One shot |
| Shield absorbs a hit                        | Energy deflection                                                                                                       | One shot |
| Explosion                                   | Deep blast with debris                                                                                                  | One shot |
| Soft landing                                | Light thud with leg creak                                                                                               | One shot |
| Hard landing                                | Heavy impact with metal stress                                                                                          | One shot |
| Lake bed hit                                | Muffled underwater thud                                                                                                 | One shot |
| Takeoff or hop                              | Engine ignition burst                                                                                                   | One shot |
| Submerging                                  | Splash into muffled bubbles                                                                                             | One shot |
| Surfacing                                   | Water breaking                                                                                                          | One shot |
| Mineral collected                           | Rising chime                                                                                                            | One shot |
| Item collected                              | Longer, distinct chime                                                                                                  | One shot |
| Mineral exposed                             | Crack with a glassy ring                                                                                                | One shot |
| Radar pulse                                 | Ping: base pitch with nothing in range, higher for a strong module signal, highest when a mineral or module is in range | One shot |
| Early-escape warning, low fuel, low battery | Warning beep, rate-limited                                                                                              | One shot |
| Bay door opening                            | Low rumble with a final clunk                                                                                           | One shot |
| Signal light turning green                  | Short beep, higher for the third                                                                                        | One shot |
| Engine lighting for the exit                | Engine ignition burst                                                                                                   | One shot |
| Lander airlock at the end of the launch     | Hiss and clunk                                                                                                          | One shot |
| Achievement, UI click, UI back              | Short UI sounds                                                                                                         | One shot |
| Thrusters firing                            | Engine roar                                                                                                             | Loop     |
| Boost                                       | Louder, higher engine                                                                                                   | Loop     |
| Turbines running                            | Soft whir with bubbles                                                                                                  | Loop     |
| Laser firing                                | Buzz and sizzle                                                                                                         | Loop     |
| Wind on the planet                          | Air, with volume following wind strength                                                                                | Loop     |
| Underwater ambience                         | Muffled low hum                                                                                                         | Loop     |

**Rules**

- Each loop follows its state exactly and has a short fade to avoid clicks.
- Underwater, music and effects pass through a low-pass filter while the screen is tinted.
- Pausing or losing focus suspends all audio, and resuming restores it. An explosion or mission end stops the loops.
- Music and effects have separate volumes in Settings, saved with the rest of the settings.
- Browsers block sound before the first user gesture. Starting audio from the Begin or Launch click solves this.
- A missing file or failed decode is ignored: the game keeps working with no visible error.

**Assets.** Every audio file must have a license that allows use in a game, whatever license the project finally chooses. Record the source, author and license in `frontend/public/audio/CREDITS.md` when adding the file. Load music on demand, not in the initial bundle. Choosing the tracks is part of Stage 8. The tracks and effects are generated by the project (D-28), and `npm run audio -w frontend` rewrites them.

## 10. Non-functional requirements

### 10.1 Performance budgets

Target device: a mid-range laptop with integrated graphics, at 1080p.

| Metric                                                                            | Budget                                  |
| --------------------------------------------------------------------------------- | --------------------------------------- |
| Frame rate in mission                                                             | 60 fps, with 1% lows at or above 45 fps |
| `step()`                                                                          | Under 1 ms on average                   |
| Largest single-frame stall in a mission                                           | Under 50 ms                             |
| Level load, from Launch to control                                                | Under 2 s                               |
| Initial JS bundle, compressed, excluding the lazily loaded mission code and audio | Under 300 KB                            |
| Laser digging                                                                     | Under 2 ms per frame                    |

**Known problems from the POC to solve up front:**

- Regenerating the terrain patch stalled for about 95 ms. Build it in a Web Worker, or split it across frames, and swap it in when ready.
- Recalculating all normals per frame while digging cost 15 ms. Update only the crater's vertices and upload only the changed ranges.
- Adding fog at runtime recompiled every material. Compile materials ahead of time during level load.

Provide a graphics quality setting (Low, Medium, High) that scales `PLANET_DETAIL`, pixel ratio and patch resolution. Default it from a short benchmark during the first load (D-29). Medium keeps the values measured below, Low lowers all three, and High only raises the pixel ratio limit to 2.

Budgets must be measured in a visible window. Hidden or background tabs throttle `requestAnimationFrame` and give meaningless numbers.

**Measured by the owner, 2026-11-05, with `?perf` on a development build,** at 1920 x 1080 on an NVIDIA GeForce RTX. This is not the target device, which has integrated graphics. The readout covers the last 600 frames, and its load time leaves out downloading the mission code.

| Level    | Phase        | Settings                        | fps | 1% lows | Worst frame | `step()` | Load   | Within budget   |
| -------- | ------------ | ------------------------------- | --- | ------- | ----------- | -------- | ------ | --------------- |
| Ferrum   | Not recorded | Before shared lights            | 99  | 47      | 22 ms       | 0.039 ms | 431 ms | Yes             |
| Terminus | Descent      | Before shared lights            | 37  | 29      | 35 ms       | 0.070 ms | 523 ms | **No**          |
| Terminus | Descent      | Shared lights                   | 88  | 32      | 35 ms       | 0.063 ms | 396 ms | **No: 1% lows** |
| Terminus | Descent      | Shared lights, pixel ratio 1    | 138 | 57      | 28 ms       | 0.052 ms | 389 ms | Yes             |
| Terminus | Descent      | Shared lights, planet detail 40 | 102 | 47      | 21 ms       | 0.053 ms | 141 ms | Yes             |
| Terminus | Orbit        | Pixel ratio capped at 1         | 144 | 134     | 8 ms        | 0.059 ms | 388 ms | Yes             |
| Terminus | Surface      | Pixel ratio capped at 1         | 144 | 132     | 8 ms        | 0.102 ms | 396 ms | Yes             |

The 144 fps look like the monitor's refresh limit. The high part of the descent is the most expensive moment, when the planet fills the screen, and its cost follows the number of pixels. So the pixel ratio stays capped at 1 unless a player chooses High (D-24, D-29). An integrated graphics card, the target device, is still to be measured.

### 10.2 Persistence

One `localStorage` key, `se3d_save`, validated with zod and versioned:

```json
{
  "version": 1,
  "introSeen": true,
  "settings": {
    "language": "es",
    "theme": "dark",
    "playerName": "Explorer",
    "quality": "medium",
    "musicVolume": 0.5,
    "sfxVolume": 0.8,
    "reducedFlash": false
  },
  "tools": ["turbines", "laser"],
  "levels": {
    "1": { "completions": 3, "bestScore": 2450, "bestTime": 150.2, "stars": 2 }
  },
  "storage": {
    "minerals": { "verdanite": 6 },
    "modules": ["fuel_tank_1"],
    "itemsCollected": ["verdania.fuel_tank_1"]
  },
  "loadout": ["fuel_tank_1"],
  "topRuns": [
    { "score": 2450, "levelId": 1, "time": 150.2, "date": "2026-11-04", "player": "Explorer" }
  ],
  "achievements": { "first_steps": "2026-11-04" },
  "stats": { "explosions": 2 }
}
```

- Migrations are ordered functions from each version to the next, and each has a test.
- Invalid data: keep every section that validates, reset the rest and show a visible warning. Never crash on load.
- Unavailable storage (private mode): play with in-memory state and show a notice.
- Save only at these moments: mission commit, settings change, `introSeen` on Begin, the loadout on Launch, and an explosion. The explosion save writes only the counter in `stats` and any achievement that the counter earns. Nothing else is saved during a mission.
- Add a Reset Progress option in Settings, with confirmation.
- Defaults for a new save: language from the browser, falling back to English. Theme from `prefers-color-scheme`.

### 10.3 Accessibility

- Every menu is fully usable by keyboard, with visible focus.
- Text contrast meets WCAG AA (4.5:1). Controls and other meaningful graphics meet 3:1. The pairs are in section 11.1, and tests read them from the stylesheet.
- Respect `prefers-reduced-motion`. Add a reduced-flash setting for explosions and damage.
- HUD information is never conveyed by color alone.
- Modals trap focus and close with `Esc` (D-30). On the result screen `Esc` goes back to the missions, and in the intro it skips. Closing a modal returns focus to what opened it.
- A held key never activates a control. A control takes `Space` or `Enter` only from a fresh press that started on it, so holding `Space` out of a mission leaves the result screen open until the player presses again. Auto-repeat of these keys activates nothing.
- The reduced-flash setting replaces the full-screen damage flash with a red edge, darkens the entry fade, removes the camera shake, and draws the explosion without additive light.

### 10.4 Security

- Content Security Policy with no inline scripts, served by the host.
- No URL parameters are read in production builds. Debug parameters (`?phase=`, `?god`, `?level=`, `?styleguide`) exist only in development builds, removed by `import.meta.env.DEV`. The POC's `window.dbg` must not ship either.
- No secrets, domains or account values in source.

### 10.5 Browser support

Latest two versions of Chrome, Edge, Firefox and Safari, with WebGL2. Without WebGL2, show a clear message instead of a blank page.

**Tested 2026-11-05 on Windows 11,** with a mission drawn, sound running and no errors in the console: Chrome 155, Edge 156 and Firefox 153, the last also with focus trapping and `Esc`. Touch was tested in Chromium's emulation of a phone, not on a phone. **Safari is not tested,** because it does not run on Windows, and neither are the versions before these. Both remain open for Stage 10.

## 11. HUD and screens

**Mission HUD**

| Element                                                                                  | Shown in                           |
| ---------------------------------------------------------------------------------------- | ---------------------------------- |
| HP, shield charges                                                                       | All live states                    |
| Planet and phase name                                                                    | All live states                    |
| Distance to atmosphere (%) and boost state                                               | Orbit                              |
| Altitude, vertical speed, impact speed with safe limit (green or red, with a text label) | Planet                             |
| Gravity multiplier, thrusters or turbines                                                | Planet                             |
| Fuel gauge with an escape reserve mark                                                   | Planet                             |
| Battery and laser gauges                                                                 | Planet, when the tool is available |
| Wind arrow and strength                                                                  | Planet, airborne and out of water  |
| Compass: arrow, distance, type                                                           | Planet                             |
| Minerals `n / total`, cargo items                                                        | Planet                             |
| Module signal status, and the last distance to a buried mineral (section 7.3)            | Planet                             |
| Short prompts (contextual, see below)                                                    | All live states                    |

The escape reserve mark comes from a small simulation of a full-thrust climb from the ground to the escape altitude, including drag, with the mission's parameters.

**Prompts**, the most relevant one at a time: "Hold Space to brake", "Space: hop, WASD: steer in the air", "Q: radar for buried minerals", "Q: radar to trace signals", "Hold E to dig here", "Turbines on", "Land before firing the laser", "Laser depleted", "The lander can't drive: press Space to hop", the early-escape warning, and so on.

**Result screens**

- **Complete:** score breakdown, stars, new records, items and minerals committed, achievements earned, tools unlocked. Buttons: Next planet (or Back to missions on the last), Replay.
- **Failed:** cause in words, what was lost from cargo, a contextual tip. Buttons: Restart, Back to missions.
- **Aborted (early escape):** counts of minerals collected and required, a note that cargo was lost. Same buttons.

The primary button gets the focus: Next planet, or Back to missions on the last planet. On a failed or aborted mission it is Restart.

### 11.1 Menu look

This covers the level selector, briefing, dossier, settings, storage, leaderboard, achievements, pause, controls help, the result screens and the achievement toast. The mission HUD, touch controls, 3D view, screen effects (`.tint`, `.damage-flash`, `.entry-fade`) and intro scenes keep their look. The title screen, `Notices`, `NoWebGLMessage`, the closing story and the intro overlay only take the new tokens and fonts. The HUD and touch controls stay in `system-ui`.

**Tokens.** They live in `ui/styles.css`, in the `:root` block for light and in the `.night, :root[data-theme='dark']` block for dark. Colors are written as lowercase hex, because the contrast tests read them that way.

| Token                  | Light                             | Dark                           | Use                                                               |
| ---------------------- | --------------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| `--color-bg`           | `#f4f5fa`                         | `#080a16`                      | Page                                                              |
| `--color-surface`      | `#ffffff`                         | `#0f1327`                      | Cards, dialogs                                                    |
| `--color-surface-2`    | `#eceef8`                         | `#151a33`                      | Inputs, tiles, cards inside dialogs                               |
| `--color-surface-3`    | `#dfe3f4`                         | `#1d2345`                      | Bars, switch track, toast                                         |
| `--color-line`         | `rgb(20 22 43 / 12%)`             | `rgb(159 176 255 / 16%)`       | Decorative dividers only                                          |
| `--color-border`       | `#6a6f8f`                         | `#7078a8`                      | Controls, at least 3:1                                            |
| `--color-text`         | `#14162b`                         | `#eef0ff`                      |                                                                   |
| `--color-muted`        | `#4a4f6e`                         | `#aeb4d6`                      |                                                                   |
| `--color-accent`       | `#2f3fb5`                         | `#9fb0ff`                      |                                                                   |
| `--color-accent-text`  | `#ffffff`                         | `#0b0d1c`                      |                                                                   |
| `--color-accent-soft`  | `rgb(47 63 181 / 9%)`             | `rgb(159 176 255 / 13%)`       | Hover, selected, hint background                                  |
| `--color-star-fill`    | `#f5b93a`                         | `#ffc857`                      |                                                                   |
| `--color-star-stroke`  | `#8f6100`                         | `#ffc857`                      | The light fill alone is too faint, so its outline carries the 3:1 |
| `--color-success`      | `#0a7361`                         | `#5ee0c1`                      |                                                                   |
| `--color-danger`       | `#b3261e`                         | `#ff9a9a`                      |                                                                   |
| `--color-scrim`        | `rgb(20 22 43 / 52%)`             | `rgb(4 5 12 / 74%)`            | Behind menu dialogs                                               |
| `--shadow-dialog`      | `0 24px 60px rgb(20 22 43 / 22%)` | `0 24px 60px rgb(0 0 0 / 55%)` | Menus only                                                        |
| `--color-locked-1/2/3` | `#d5d9ea` `#a9afcb` `#6f7595`     | `#5b6190` `#2c3157` `#12152b`  | Locked planet orb                                                 |

Shapes: radius 12 for controls, 14 to 20 for cards and tiles, 28 for dialogs. Spacing: 4, 8, 12, 16, 24, 32, 48. Touch targets are at least 44 px. These are visual values, so they stay in CSS and not in `core/constants.ts`.

**Fonts (D-38).** Space Grotesk for headings, Inter for body text at 15/22, JetBrains Mono for designations and telemetry. They are self-hosted woff2 files in `ui/fonts/`, Latin subset, with `font-display: swap`. Vite hashes them, so D-34 caches them as immutable. `public/fonts/CREDITS.md` holds their source and the OFL text. No label may truncate its Spanish text.

**In-game overlays (D-39).** Pause, result and controls help always use the dark tokens, through a `.night` class. They use flat scrims, with no `backdrop-filter` and no large shadow, because they lie over the mission canvas (section 10.1). So does the toast's shield. Menus with no canvas behind them may use shadows.

**One DOM for all sizes.** No screen renders separate trees for desktop and mobile. CSS restyles the same elements, at two breakpoints:

- **Compact, `max-width: 600px`.** The toolbar becomes a bar fixed at the bottom, 56 px plus `env(safe-area-inset-bottom)`, with Missions, Storage, Leaderboard, Achievements and Settings. Missions is a non-interactive marker with `aria-current="page"`, hidden on larger screens. The language switch stays at the top. Menu dialogs become bottom sheets, with top corners of 28 px, a maximum height of 94 dvh, internal scroll with `overscroll-behavior: contain`, and their single Close button sticky at the bottom. The briefing stays a page, in one column, with Launch sticky at the bottom.
- **Landscape game, `(max-height: 500px) and (orientation: landscape)`.** Pause shows its buttons in a 2 by 2 grid. Result and failed use two columns.

`100dvh` is used, never `100vh`. The page does not scroll behind an open dialog, through `body:has([aria-modal='true'])` in CSS, because `ui` may not touch the document (section 3.7).

**Components, all presentational.**

- `PlanetOrb`: an SVG planet from `worldType` (optional, with a neutral fallback) and a size of 52, 84, 96 or 120. `locked` uses the locked tokens and draws a lock. Worlds of the same type look the same.
- `AchievementShield`: an `id`, a state and a size. Its tier comes from `content/achievements` (D-42). Its gradient ids come from `useId()`, with everything but letters and digits removed.
- `Stars`: draws SVG stars, with a filled star as fill and stroke, and an empty star as an outline. It keeps `role="img"`, its `aria-label`, and the `★★☆` text visually hidden (D-41). On the result of a complete mission they pop once, 180 ms apart.
- `Icon`: the stroke icon set, on a 24 px grid. Icons are `aria-hidden` and never add to a button's text.

**Achievement shields.**

| State    | When                      | Look                                                                                                     |
| -------- | ------------------------- | -------------------------------------------------------------------------------------------------------- |
| `earned` | It has a date             | Metal rim in the tier's color, dark enamel face in both themes, glyph in the tier's light tone, chevrons |
| `locked` | Not earned, not concealed | Dashed outline, surface fill, muted glyph, small lock                                                    |
| `hidden` | Concealed                 | The same as locked, with `?` in place of the glyph                                                       |

Bronze has 1 chevron, silver 2 and gold 3, so a tier is never shown by color alone (section 10.3). Each `li` keeps its `aria-label` and the shield is `aria-hidden`. The state also reads as text: the earned date, or "Locked". The screen shows a progress bar and a count per tier. The grid has 6 columns on desktop and 2 on compact, and the earned date never wraps.

The toast shows a 40 px shield, its label and the name, at the top right, or full width less 16 px margins on compact. Its duration, stacking and `pointer-events: none` do not change, and it never takes the focus. The gain row of the result shows a 34 px shield.

**Screens.**

- **Settings:** language and theme apply at once. Sliders show a number beside their label, outside it, so the slider's name stays "Music". The reduced flash switch is a real checkbox. The reset row explains itself, and its confirmation replaces it, with `role="alert"`, "Yes, erase everything" in danger color, and Cancel keeping the focus.
- **Briefing:** modules use `aria-pressed`, and `disabled` with the look to match. The slot pips are `aria-hidden`, and the `Slots: n / m` text stays. With no modules owned, the existing explanation replaces the grid and the pips.
- **Storage:** minerals keep their rendered previews and silhouettes. "From" and "Recovered" stay separate lines.
- **Result:** aborted uses the failed layout. Next planet or Back to missions is the primary button.
- **Controls help:** each action's keys are one `kbd`, so "W A S D" is a single keycap, as a test reads it.
- **Motion:** dialogs fade and rise 8 px in 150 ms, and sheets slide up in 220 ms. All of it, and the stars' pop, is off under `prefers-reduced-motion`. The reduced flash setting is separate.

**Labels and values (D-41).** On level cards and in the briefing, `Best score: 2480` and `Fuel: 80` stay as one line of text in one style. In the result, the leaderboard and the dossier, the label and the value are separate elements, so that the value can be larger or aligned.

**What keeps the tests valid.** There is exactly one Close button per dialog, and no header X. Roles and accessible names do not change. `.level-card[data-locked='true']` keeps an `opacity` that leaves its muted text at AA. New view fields and screen props are optional.

### 11.2 Style guide and how to change the look

Section 11.1 says what the look is. The style guide shows it, and it is the visual reference for any later change (D-43). Run `npm run dev` and open `/?styleguide`.

It is one page in `app/screens/StyleGuide.tsx`, which draws the real components with the real stylesheet: tokens, type, icons, controls, orbs, shields, stars, screens and overlays, with a switch for theme and language. Its data comes from the real viewmodels, over a made-up save that it never stores. It exists only in development builds, and no part of it reaches the production build. It does not emulate a screen size, so narrow the window to see the compact rules.

**When changing anything in the menus:**

1. **Look first.** Open the guide, and reuse what is there before adding something new.
2. **Spec first.** A new token, component or rule goes into section 11.1 before the code. The values live in `ui/styles.css`, and section 11.1 lists them. Nothing else repeats them.
3. **Colors are tokens.** A new color is a `--color-*` token in both the light and the dark block, in lowercase hex where it can be, with its contrast pair added to T-LOOK. The exceptions are the fixed art of orbs and shields, which has no theme.
4. **Sizes stay in CSS.** Radii, spacing and breakpoints use the scales of section 11.1, and only gameplay values go in `core/constants.ts`.
5. **New visual components join the guide.** T-LOOK fails on a `ui` component that the guide does not draw, on a token or icon that it does not show, and on an orb or shield that it is missing. `MissionHud`, `TouchControls`, `ScreenEffects`, `NoWebGLMessage` and `CongratulationsScreen` are left out, because section 11.1 does not restyle them.
6. **Keep one DOM.** Use the two breakpoints of section 11.1, never a separate tree per size.
7. **Over the mission, stay flat.** Overlays use `.night`, with no shadow and no blur.
8. **Check before finishing.** Both themes and both languages in the guide, then the real screens at 390 by 844 and at 320 px wide.

**A new design proposal** is a visual reference, not code to paste. Before any code, compare it with what the tests read, then write what is accepted into section 11.1. The usual conflicts are in "What keeps the tests valid" above and in D-41: inline styles and remote fonts that the CSP refuses, text split across elements, duplicate buttons, and hardcoded values that a scenario reads. Proposals and their exports stay out of the repository, so that the spec remains the only source.

## 12. Gherkin scenarios

Tags: `@sim` runs in Node with no browser, against `step()` and other pure functions. `@ui` runs in a browser through Playwright. Copy each block to `frontend/features/<name>.feature` in Stage 0. Only the scenarios listed in `active-scenarios.json` run (section 3.6). Scenario IDs are stable, and each stage in section 14 refers to them. "Given a mission on a test level" means a small fixture level with known terrain.

### 12.1 Orbit

```gherkin
@sim
Feature: Orbit

  @ORB-01
  Scenario: Departure leads to orbit
    Given a new mission
    When 3 seconds pass
    Then the mission state is ORBIT

  @ORB-02
  Scenario Outline: Movement input moves the lander
    Given a mission in ORBIT with the lander at the center
    When the input is "<input>" for 1 second
    Then the lander has moved toward "<direction>"

    Examples:
      | input     | direction |
      | moveX +1  | right     |
      | moveX -1  | left      |
      | moveY +1  | up        |
      | moveY -1  | down      |

  @ORB-03
  Scenario: There is no invisible wall
    Given a mission in ORBIT
    When the player holds move right for 10 seconds
    Then the lander's X position keeps increasing during the whole time

  @ORB-04
  Scenario: Flying sideways does not escape the field
    Given a mission in ORBIT
    When the player holds move right for 20 seconds
    Then all asteroids stay within the field limits around the lander

  @ORB-05
  Scenario: A collision costs HP and pushes the lander away
    Given a mission in ORBIT with 3 HP
    When an asteroid reaches the lander
    Then the lander has 2 HP
    And the lander receives knockback away from the asteroid
    And the lander is invulnerable for 1.5 seconds
    And a Damaged event is emitted

  @ORB-06
  Scenario: No damage while invulnerable
    Given a mission in ORBIT with the lander invulnerable
    When an asteroid reaches the lander
    Then the lander's HP does not change

  @ORB-07
  Scenario: Pirates also cause damage
    Given a mission in ORBIT with 3 HP
    When a pirate ship reaches the lander
    Then the lander has 2 HP

  @ORB-08
  Scenario: A shield absorbs a collision
    Given a mission in ORBIT with the module shield_1 equipped and 3 HP
    When an asteroid reaches the lander
    Then the lander has 3 HP
    And the shield has 0 charges
    When another asteroid reaches the lander after the invulnerability ends
    Then the lander has 2 HP

  @ORB-09
  Scenario: Boost shortens the orbit
    Given two missions in ORBIT on the same seed
    When one holds boost and the other does not
    Then the boosted mission reaches the distance goal in about half the time

  @ORB-10
  Scenario: Reaching the goal starts the descent
    Given a mission in ORBIT at 99 percent of the distance goal
    When the goal is reached
    Then the mission state is ENTRY
    And the lander is at the start altitude

  @ORB-11
  Scenario: Orbit does not use fuel
    Given a mission in ORBIT with full fuel
    When the player flies for 10 seconds
    Then the fuel is still full
```

### 12.2 Flight, landing and hopping

```gherkin
@sim
Feature: Flight and landing

  @FLT-01
  Scenario Outline: The fall depends on gravity
    Given a mission in DESCENT on a level with gravity <g>
    When 5 seconds pass with no input
    Then the fall distance is greater on higher gravity

    Examples:
      | g   |
      | 0.5 |
      | 1.6 |

  @FLT-02
  Scenario: Thrust burns fuel and slows the fall
    Given a mission in DESCENT falling at 40 m/s
    When the player holds Space for 2 seconds
    Then the vertical speed is lower than 40 m/s
    And fuel has dropped by 4 units

  @FLT-03
  Scenario: Sideways movement burns less fuel
    Given a mission in DESCENT
    When the player holds move right for 2 seconds
    Then fuel has dropped by 1 unit

  @FLT-04
  Scenario: Wind pushes an airborne lander
    Given a mission in DESCENT on a level with wind
    When 5 seconds pass with no input
    Then the lander has moved horizontally
    And the movement follows the wind direction

  @FLT-05
  Scenario: A soft landing is safe
    Given a mission falling at 8 m/s just above the ground with 3 HP
    When the lander touches the ground
    Then the lander is parked
    And the lander has 3 HP
    And the mission state is SURFACE

  @FLT-06
  Scenario: A hard landing costs 1 HP
    Given a mission falling at 18 m/s just above the ground with 3 HP
    When the lander touches the ground
    Then the lander is parked
    And the lander has 2 HP

  @FLT-07
  Scenario: A crash destroys the lander at any HP
    Given a mission falling at 46 m/s just above the ground with 3 HP
    When the lander touches the ground
    Then the mission state is EXPLODING

  @FLT-08
  Scenario: Sideways speed counts toward the impact
    Given a mission falling at 8 m/s with 20 m/s of sideways speed just above the ground
    When the lander touches the ground
    Then the impact is about 12.8 m/s
    And the lander loses 1 HP

  @FLT-09
  Scenario: The lander cannot drive
    Given a parked lander
    When the player holds move right for 2 seconds
    Then the lander has not moved
    And no fuel has been used
    And a "cannot drive" hint event is emitted

  @FLT-10
  Scenario: A parked lander ignores the wind
    Given a parked lander on a level with strong wind
    When 5 seconds pass
    Then the lander has not moved

  @FLT-11
  Scenario: Pressing Space hops
    Given a parked lander with 50 fuel
    When the player presses Space
    Then the lander is airborne with an upward speed of 10 m/s
    And fuel has dropped by 2 units

  @FLT-12
  Scenario: Holding Space through touchdown does not bounce
    Given a lander braking with Space held just above the ground
    When the lander touches the ground with Space still held
    Then the lander stays parked for the next 60 steps
    And no fuel is used while parked

  @FLT-13
  Scenario: Steering works in the air
    Given a lander airborne after a hop
    When the player holds move forward for 2 seconds
    Then the lander has moved forward

  @FLT-14
  Scenario: With no fuel the thrusters stop
    Given a lander in the air with 0 fuel
    When the player holds Space
    Then the vertical speed keeps growing downward

  @FLT-15
  Scenario: Stranded on the ground after the timeout
    Given a parked lander with 0 fuel
    When 3 seconds pass
    Then the mission state is FAILED with the cause "stranded"

  @FLT-16
  Scenario: Determinism
    Given two missions with the same level, seed and input sequence
    When both run for 2 minutes of simulation
    Then their final states are identical
```

### 12.3 Water and turbines

```gherkin
@sim
Feature: Water and turbines

  @WAT-01
  Scenario: Turbines replace thrusters in water
    Given a lander underwater with 50 fuel and 100 battery
    When the player holds Space for 1 second
    Then battery has dropped by 6 units
    And fuel has not changed
    And the active propulsion is turbines

  @WAT-02
  Scenario: Thrusters return above the surface
    Given a lander rising through the water surface with Space held
    When the lander is above the surface
    Then the active propulsion is thrusters
    And fuel is being used

  @WAT-03
  Scenario: The lander sinks slowly with no input
    Given a lander underwater with no input
    When 2 seconds pass
    Then the lander has sunk
    And no battery has been used

  @WAT-04
  Scenario: The battery recharges only out of the water
    Given a lander with 50 battery
    When it stays underwater for 2 seconds with no input
    Then the battery is 50
    When it stays out of the water for 2 seconds
    Then the battery is 53

  @WAT-05
  Scenario: Wind does not act underwater
    Given a lander underwater on a level with strong wind and no input
    When 3 seconds pass
    Then the lander has not moved horizontally

  @WAT-06
  Scenario: Empty battery on the lake bed strands the lander
    Given a lander on a lake bed with 0 battery
    When 3 seconds pass
    Then the mission state is FAILED with the cause "battery"

  @WAT-07
  Scenario: A hard hit on the lake bed costs HP
    Given a lander underwater falling at 15 m/s just above the lake bed
    When it reaches the bottom
    Then the lander loses 1 HP

  @WAT-08
  Scenario: Lava destroys the lander
    Given a mission on a level with a lava liquid
    When the lander touches the lava
    Then the mission state is EXPLODING

  @WAT-09
  Scenario: Acid drains the battery twice as fast
    Given a lander submerged in acid with 100 battery
    When the player holds Space for 1 second
    Then battery has dropped by 12 units

  @WAT-10
  Scenario: Water with no turbines strands the lander
    Given a mission on a level with water, with turbines not available
    When the lander enters the water
    Then the player's input gives no propulsion
    And 3 seconds after reaching the bed the mission state is FAILED
```

### 12.4 Minerals, radar and laser

```gherkin
@sim
Feature: Minerals and tools

  @MIN-01
  Scenario: A surface mineral is collected by contact
    Given a surface mineral 2 metres from the lander
    When one step passes
    Then the mineral is in cargo
    And a MineralCollected event is emitted

  @MIN-02
  Scenario: An airborne lander can collect by contact
    Given a lander flying through a surface mineral
    When it comes within the contact radius
    Then the mineral is in cargo

  @MIN-03
  Scenario: An underwater mineral is collected by contact
    Given a lander on a lake bed 2 metres from an underwater mineral
    When one step passes
    Then the mineral is in cargo

  @MIN-04
  Scenario: A buried mineral cannot be collected before it is exposed
    Given a parked lander directly above a buried mineral that is not exposed
    When 1 second passes
    Then the mineral is not in cargo

  @MIN-05
  Scenario: A buried mineral is not on the compass before detection
    Given a level whose only remaining mineral is buried and not detected
    Then the compass shows "use radar"

  @MIN-06
  Scenario: Radar out of range reports only the distance
    Given a buried mineral 92 metres from the lander
    When the player presses Q
    Then a radar event reports about 90 metres
    And the mineral is not detected

  @MIN-07
  Scenario: Radar in range locates the mineral
    Given a buried mineral 30 metres from the lander
    When the player presses Q
    Then the mineral is detected
    And a beacon shows for 6 seconds
    And the compass points at the mineral

  @MIN-08
  Scenario: Radar has a cooldown
    Given the player has just used the radar
    When the player presses Q again within 1.5 seconds
    Then no new pulse is emitted

  @MIN-09
  Scenario: The laser digs only while parked
    Given a lander in the air with laser charge
    When the player holds E for 1 second
    Then no crater exists
    And the laser charge has not changed

  @MIN-10
  Scenario: The laser digs a crater and spends its charge
    Given a parked lander with 6 seconds of laser charge
    When the player holds E for 2 seconds
    Then a crater 3 metres deep exists under the lander
    And the laser charge is 4 seconds
    And the lander has followed the floor down

  @MIN-11
  Scenario: Digging in the same place deepens one crater
    Given a parked lander over a crater
    When the player digs again without moving
    Then the same crater gets deeper
    And no new crater is created

  @MIN-12
  Scenario: Digging exposes and collects the mineral
    Given a parked lander directly above a buried mineral
    When the player holds E until the mineral is exposed
    Then a MineralExposed event is emitted
    And the mineral is in cargo by contact

  @MIN-13
  Scenario: Digging in the wrong place can waste the laser
    Given a parked lander far from any buried mineral with 6 seconds of laser charge
    When the player holds E for 7 seconds
    Then the laser charge is 0
    And the mineral is not exposed

  @MIN-14
  Scenario: Craters survive terrain regeneration
    Given a crater at a known point
    When the terrain patch regenerates
    Then the ground height at that point is unchanged

  @MIN-15
  Scenario: A required tool is always provided
    Given a level whose minerals include a buried one
    When a mission starts with no unlocked tools
    Then the laser is available
```

### 12.5 Escape and mission end

```gherkin
@sim
Feature: Escape and mission end

  @ESC-01
  Scenario: The last mineral starts the escape
    Given a mission in SURFACE with one required mineral left
    When the mineral is collected
    Then the mission state is ESCAPE

  @ESC-02
  Scenario: Reaching the altitude with everything completes the mission
    Given a mission in ESCAPE
    When the lander reaches the escape altitude
    Then the mission state is COMPLETE

  @ESC-03
  Scenario: Leaving early aborts the mission
    Given a mission in SURFACE with 1 of 3 minerals in cargo
    When the lander reaches the escape altitude
    Then the mission state is ABORTED
    And the result reports 1 of 3 minerals

  @ESC-04
  Scenario: The escape is not armed during entry
    Given a mission that has just entered DESCENT
    When the player holds Space for 6 seconds and rises above the start altitude
    Then the mission state is still DESCENT

  @ESC-05
  Scenario: The escape arms after a real descent
    Given a mission in DESCENT that has dropped 100 metres below the start altitude
    When the lander climbs back to the start altitude
    Then the mission state is ABORTED

  @ESC-06
  Scenario: A warning appears before an early escape
    Given a mission in SURFACE with minerals missing
    When the lander climbs within 200 metres of the escape altitude
    Then an early-escape warning event reports the metres left

  @ESC-07
  Scenario: No warning with everything on board
    Given a mission in ESCAPE
    When the lander climbs within 200 metres of the escape altitude
    Then no early-escape warning is emitted

  @ESC-08
  Scenario: Optional items are not needed to complete
    Given a mission with all required minerals and an uncollected optional item
    When the lander reaches the escape altitude
    Then the mission state is COMPLETE

  @ESC-09
  Scenario Outline: Damage to zero explodes the lander
    Given a mission in <state> with 1 HP
    When the lander takes damage from <cause>
    Then the mission state is EXPLODING
    And after 2.2 seconds the mission state is FAILED

    Examples:
      | state   | cause        |
      | ORBIT   | an asteroid  |
      | ORBIT   | a pirate     |
      | SURFACE | hard landing |

  @ESC-10
  Scenario: Running out of fuel does not explode the lander
    Given a parked lander with 0 fuel
    When the stranded timeout passes
    Then the mission state is FAILED
    And no Exploded event was emitted
```

### 12.6 Input

```gherkin
@ui
Feature: Input handling

  @INP-01
  Scenario: Losing focus releases keys and pauses
    Given a mission in progress with the player holding move right
    When the window loses focus
    Then no movement key is considered held
    And the mission is paused

  @INP-02
  Scenario: Arrow keys do not scroll the page
    Given a mission in progress
    When the player presses an arrow key or Space
    Then the page does not scroll

  @INP-03
  Scenario: Key repeat does not count as a new press
    Given a parked lander
    When the Space key auto-repeats while held
    Then only one hop happens

  @INP-04
  Scenario: R does not restart a live mission
    Given a mission in progress
    When the player presses R
    Then the mission continues

  @INP-05
  Scenario: Touch controls on touch devices
    Given a touch device
    When a mission starts
    Then the on-screen controls are visible
    And they drive the same actions as the keyboard

  @INP-06
  Scenario: Escape opens the pause menu
    Given a mission in progress
    When the player presses Escape
    Then the mission is paused
    And the options Continue, Restart and Exit to missions are shown

  @INP-07
  Scenario: Exit from pause saves nothing
    Given a paused mission with a mineral in cargo
    When the player chooses Exit to missions
    Then the level selector shows
    And storage has not changed

  @INP-08
  Scenario: Restart from pause resets the mission
    Given a paused mission with a mineral in cargo and a crater dug
    When the player chooses Restart
    Then a new mission starts with empty cargo and no craters

  @INP-09
  Scenario Outline: Both key sets give the same input
    Given a mission in progress
    When the player holds "<key>"
    Then the input frame has <input>

    Examples:
      | key        | input    |
      | KeyD       | moveX +1 |
      | ArrowRight | moveX +1 |
      | KeyA       | moveX -1 |
      | ArrowLeft  | moveX -1 |
      | KeyW       | moveY +1 |
      | ArrowUp    | moveY +1 |
      | KeyS       | moveY -1 |
      | ArrowDown  | moveY -1 |

  @INP-10
  Scenario: A paused mission does not advance
    Given a live mission that is paused
    When 10 seconds of real time pass
    Then the mission time and the lander's state are unchanged
```

### 12.7 Level selection and unlocking

```gherkin
Feature: Level selection

  @sim @LVL-01
  Scenario: A new player has only level 1
    Given a new save
    Then level 1 is unlocked
    And level 2 is locked

  @sim @LVL-02
  Scenario: Completing a level unlocks the next
    Given a save where level 2 is locked
    When level 1 is completed
    Then level 2 is unlocked

  @sim @LVL-03
  Scenario: Failing does not unlock
    Given a save where level 2 is locked
    When a mission on level 1 ends in FAILED
    Then level 2 is still locked

  @sim @LVL-04
  Scenario: Aborting does not unlock
    Given a save where level 2 is locked
    When a mission on level 1 ends in ABORTED
    Then level 2 is still locked

  @ui @LVL-05
  Scenario: A locked card has info but no play button
    Given level 2 is locked
    When the level selector shows
    Then the level 2 card shows a lock and an info button
    And it has no play button

  @ui @LVL-06
  Scenario: The dossier opens for locked levels too
    Given level 5 is locked
    When the player opens its info
    Then the dossier shows the code, name, distance, mass, gravity and three lore paragraphs

  @ui @LVL-07
  Scenario: A card shows best results
    Given level 1 has a best score of 2450, a best time of 150 seconds and 2 stars
    When the level selector shows
    Then the level 1 card shows those results

  @ui @LVL-08
  Scenario: The internal id is never displayed
    When the level selector shows
    Then no numeric level id is visible

  @sim @LVL-09
  Scenario: Completing a tool level unlocks the tool everywhere
    Given a save with no tools
    When level 3 is completed
    Then the tools "turbines" and "laser" are unlocked
    And a mission on level 1 has the laser available

  @ui @LVL-10
  Scenario: Completing the last level congratulates the player
    Given level 12 has never been completed
    When level 12 is completed
    Then a congratulations screen is shown

  @ui @LVL-11
  Scenario: Next planet continues the campaign
    Given the result screen of level 3 after completion
    When the player chooses Next planet
    Then the briefing of level 4 is shown
```

### 12.8 Cargo, storage and modules

```gherkin
Feature: Cargo and storage

  @sim @STO-01
  Scenario: Cargo is committed on completion
    Given a mission with a mineral and an optional item in cargo
    When the mission reaches COMPLETE
    Then storage contains the mineral and the module

  @sim @STO-02
  Scenario Outline: Cargo is lost without completion
    Given a mission with an optional item in cargo
    When the mission ends by <ending>
    Then storage does not contain the module
    And the item is available again on the next run

    Examples:
      | ending        |
      | an explosion  |
      | being stranded|
      | early escape  |
      | restart       |
      | exit to menu  |

  @ui @STO-03
  Scenario: Reloading during a mission commits nothing
    Given a mission with an optional item in cargo
    When the page is reloaded
    Then storage does not contain the module

  @sim @STO-04
  Scenario: A replay also commits
    Given level 1 has already been completed and its item was not collected
    When the player replays level 1, collects the item and completes the mission
    Then storage contains the module

  @sim @STO-05
  Scenario: A collected item does not appear again
    Given the module of a level is already in storage
    When a new mission starts on that level
    Then the item is not in the level

  @sim @STO-06
  Scenario: Required minerals appear on replays and add up
    Given storage holds 2 verdanite
    When level 1 with 2 verdanite minerals is completed
    Then storage holds 4 verdanite

  @sim @STO-07
  Scenario: An item may require a tool
    Given a level with a buried item that requires the laser, and a save without the laser
    When a mission starts
    Then the item exists but cannot be exposed

  @sim @STO-08
  Scenario: The tool opens the old item
    Given a save with the laser unlocked
    When a mission starts on that level and the player digs at the item's site
    Then the item is exposed and can be collected

  @sim @STO-09
  Scenario Outline: Modules change the mission
    Given a level with 60 fuel
    When a mission starts with the module <module>
    Then <effect>

    Examples:
      | module       | effect                                 |
      | fuel_tank_1  | the mission starts with 75 fuel        |
      | hull_plating | the mission starts with 4 HP           |
      | gyro         | wind force is half of the level's      |
      | shocks       | the safe impact is 14 m/s              |
      | radar_array  | the radar radius is 90 metres          |
      | prospector   | all minerals are detected from the start |

  @sim @STO-10
  Scenario: Modules do not change the level's base data
    Given a mission started with the module fuel_tank_1
    Then the level config still has 60 fuel

  @ui @STO-11
  Scenario: Storage shows found and unknown things
    Given storage holds verdanite and the module fuel_tank_1
    When the player opens Storage
    Then verdanite shows with its count
    And fuel_tank_1 shows with its effect and origin planet
    And things not found show as silhouettes

  @sim @STO-13
  Scenario: Radar shows items but the compass does not
    Given an uncollected item 30 metres from the lander
    When the player presses Q
    Then a beacon shows on the item
    And the compass does not point at the item

  @sim @STO-14
  Scenario: A module with no usable tool has no effect
    Given a level without turbines and a save without turbines
    When a mission starts with battery_1 equipped
    Then the mission has no battery

  @ui @STO-12
  Scenario: The HUD marks cargo as unconfirmed
    Given a mission in progress
    When the lander collects an optional item
    Then the HUD shows the item in cargo as unconfirmed
```

### 12.9 Loadout

```gherkin
Feature: Loadout

  @ui @LOA-01
  Scenario: The briefing lets the player equip owned modules
    Given storage holds 4 modules
    When the player opens a briefing
    Then those modules can be equipped in 3 slots
    And a fourth cannot be added

  @ui @LOA-02
  Scenario: Resources reflect the loadout
    Given a briefing for a level with 60 fuel
    When the player equips fuel_tank_1
    Then the briefing shows 75 fuel

  @ui @LOA-03
  Scenario: Recommended modules are marked
    Given a level that recommends gyro, and a player who owns it
    When the briefing opens
    Then gyro is marked as recommended

  @ui @LOA-04
  Scenario: A mission can start with an empty loadout
    Given a player with an empty loadout
    When the player chooses Launch
    Then the mission starts

  @ui @LOA-05
  Scenario: The loadout is remembered
    Given a player who launched with gyro equipped
    When the player opens another briefing
    Then gyro is still equipped

  @sim @LOA-06
  Scenario: Same-family modules stack
    Given a level with 60 fuel
    When a mission starts with fuel_tank_1 and fuel_tank_2
    Then the mission starts with 100 fuel

  @sim @LOA-07
  Scenario: Every level can be completed with no modules
    Given the reference pilot with an empty loadout
    When it plays each of the 12 levels
    Then it completes all of them
```

### 12.10 Score, leaderboard and achievements

```gherkin
Feature: Score and leaderboard

  @sim @SCO-01
  Scenario: The score formula
    Given a completed mission with 2 minerals, 1 item, 40 percent fuel, 3 HP, 150 seconds and a par of 180
    Then the score is 2450

  @sim @SCO-02
  Scenario: Time past par gives no negative bonus
    Given a completed mission finished 60 seconds over par
    Then the time bonus is 0

  @sim @SCO-03
  Scenario Outline: Stars
    Given a completed mission <time> par with <hp> HP lost
    Then it earns <stars> stars

    Examples:
      | time  | hp | stars |
      | over  | 0  | 1     |
      | under | 2  | 2     |
      | under | 0  | 3     |

  @sim @SCO-04
  Scenario: Best results update only when beaten
    Given a level with a best score of 3000 and a best time of 100 seconds
    When a run completes with a score of 2500 and a time of 90 seconds
    Then the best score is 3000
    And the best time is 90 seconds

  @sim @SCO-05
  Scenario: Failed runs are not recorded
    Given a mission ending in FAILED
    Then the top runs and best results have not changed

  @sim @SCO-06
  Scenario: The top runs list keeps the best 10
    Given 10 top runs with a lowest score of 2000
    When a run completes with a score of 2100
    Then the list has 10 runs
    And the 2000 run is gone

  @sim @SCO-07
  Scenario: The campaign total adds best scores per level
    Given best scores of 2000 on level 1 and 3000 on level 2
    Then the campaign total is 5000

  @ui @SCO-08
  Scenario: The result screen explains the score
    Given a completed mission
    Then the result screen shows each score component, the total and the stars
    And it marks new records

  @ui @SCO-09
  Scenario: The leaderboard screen
    Given a save with results
    When the player opens the leaderboard
    Then it shows results by level, the top runs and the campaign total
```

```gherkin
Feature: Achievements

  @sim @ACH-01
  Scenario: An achievement unlocks when its condition is met
    Given the achievement first_steps is locked
    When level 1 is completed
    Then first_steps is unlocked

  @sim @ACH-02
  Scenario: Failed runs do not grant achievements
    Given a mission that lands with impact under 2 m/s and later ends in FAILED
    Then feather is still locked

  @sim @ACH-03
  Scenario: Explosions count across failed runs
    Given a save with 9 explosions
    When the lander explodes
    Then boom is unlocked

  @sim @ACH-04
  Scenario: Returning for an item
    Given level 1 was completed before
    When the player replays level 1 and commits an item
    Then returning is unlocked

  @ui @ACH-05
  Scenario: A toast announces an achievement
    When an achievement unlocks
    Then a toast shows its name

  @ui @ACH-06
  Scenario: Hidden achievements stay hidden
    Given hopper is locked
    When the player opens Achievements
    Then it shows as "???"
```

### 12.11 Story intro

```gherkin
@ui
Feature: Story intro

  @INT-01
  Scenario: The intro shows on the first visit
    Given a new save
    When the game loads
    Then the intro start screen shows a title, Begin and Skip

  @INT-02
  Scenario: Begin starts the story and marks it as seen
    Given the intro start screen
    When the player presses Begin
    Then the first paragraph shows
    And music attempts to play
    And the save records the intro as seen

  @INT-03
  Scenario: Skip does not mark it as seen
    Given the intro start screen
    When the player presses Skip
    Then the level selector shows
    When the game is reloaded
    Then the intro shows again

  @INT-04
  Scenario: The intro does not repeat once seen
    Given a save where the intro was seen
    When the game loads
    Then the level selector shows directly

  @INT-05
  Scenario: Paragraphs auto-advance
    Given the story is on paragraph 1
    When the paragraph duration passes
    Then paragraph 2 shows

  @INT-06
  Scenario Outline: Scenes follow the story
    When the story reaches paragraph <p>
    Then the active scene is "<scene>"

    Examples:
      | p | scene     |
      | 1 | city      |
      | 2 | city      |
      | 3 | departure |
      | 4 | departure |
      | 5 | approach  |
      | 6 | approach  |

  @INT-07
  Scenario: The story ends in the level selector
    Given the story is on the last paragraph
    When the paragraph duration passes
    Then the overlay dissolves
    And the music fades out
    And the level selector shows

  @INT-08
  Scenario: Mute
    Given the story is playing with music
    When the player presses the mute toggle
    Then the music is muted and the story continues

  @INT-09
  Scenario: A missing audio file does not break the intro
    Given the audio file cannot be loaded
    When the player presses Begin
    Then the story runs normally with no visible error

  @INT-10
  Scenario: Replay
    Given the level selector and no mission running
    When the player presses Replay intro
    Then the intro start screen shows

  @INT-11
  Scenario: Replay is not available during a mission
    Given a mission in progress
    Then the Replay intro control is not shown

  @INT-12
  Scenario: Reduced motion
    Given the system prefers reduced motion
    When the intro plays
    Then decorative animation is disabled
    And all paragraphs still show

  @INT-13
  Scenario: The story follows the language
    Given the language is Spanish
    When the story plays
    Then the paragraphs are in Spanish
```

### 12.12 Saves, settings and language

```gherkin
Feature: Saves and settings

  @sim @SAV-01
  Scenario: A corrupt save does not crash
    Given a save that is not valid JSON
    When it is loaded
    Then a new save is used
    And a warning is reported

  @sim @SAV-02
  Scenario: Partial corruption keeps what is valid
    Given a save with valid levels and an invalid storage section
    When it is loaded
    Then the levels are kept
    And storage is reset
    And a warning is reported

  @sim @SAV-03
  Scenario: Old versions migrate
    Given a save of a previous version
    When it is loaded
    Then it is migrated to the current version with its progress

  @sim @SAV-04
  Scenario: Tampered values are rejected
    Given a save listing a module that does not exist and a negative best score
    When it is loaded
    Then those values are discarded

  @sim @SAV-05
  Scenario: The commit is atomic
    Given a mission reaching COMPLETE
    When the commit is written
    Then storage, score, stars, unlocks and achievements are all written in a single save

  @ui @SAV-06
  Scenario: Storage unavailable
    Given localStorage is not available
    When the game loads
    Then it can be played
    And a notice says progress will not be saved

  @ui @SAV-07
  Scenario: Reset progress asks first
    When the player chooses Reset Progress in Settings
    Then a confirmation is required before anything is erased

  @ui @SET-01
  Scenario: Language change
    Given the language is English
    When the player switches to Spanish
    Then all visible text changes without a reload
    And the choice is remembered

  @sim @SET-02
  Scenario: Translation files match
    Then en.json and es.json have the same keys and no empty values

  @ui @SET-03
  Scenario: Theme change
    When the player switches the theme
    Then the menus change theme
    And the choice is remembered

  @ui @SET-04
  Scenario: No WebGL
    Given a browser without WebGL2
    When the game loads
    Then a clear message is shown instead of a blank page

  @ui @SET-05
  Scenario: Debug parameters are ignored in production
    Given a production build
    When the page opens with ?god or ?phase=surface
    Then the game behaves normally
    And window.dbg is not defined
```

### 12.13 Music and sound

```gherkin
Feature: Music and sound

  @sim @AUD-01
  Scenario Outline: Events produce sound cues
    When the event <event> happens
    Then the cue "<cue>" is requested

    Examples:
      | event                   | cue          |
      | collision with asteroid | crash        |
      | shield absorbs a hit    | deflect      |
      | exploded                | explosion    |
      | soft landing            | land_soft    |
      | hard landing            | land_hard    |
      | lifted off              | ignition     |
      | submerged               | splash       |
      | surfaced                | surface      |
      | mineral collected       | collect      |
      | mineral exposed         | expose       |
      | radar pulse             | radar        |

  @sim @AUD-02
  Scenario Outline: Loops follow their state
    Given a mission where <state>
    Then the loop "<loop>" is active

    Examples:
      | state                     | loop      |
      | thrusters are firing      | thrusters |
      | turbines are running      | turbines  |
      | the laser is firing       | laser     |
      | the lander is underwater  | underwater |

  @sim @AUD-03
  Scenario: Loops stop with their state
    Given the thrusters are firing
    When the player releases Space
    Then the thrusters loop is not active

  @sim @AUD-04
  Scenario: An explosion stops every loop
    Given the thrusters and wind loops are active
    When the lander explodes
    Then no loop is active
    And the explosion cue is requested

  @sim @AUD-05
  Scenario: Warnings are rate-limited
    Given fuel is low
    When 2 seconds pass
    Then the warning cue is requested at most once

  @sim @AUD-06
  Scenario: The campaign has varied music
    Then every level names a track that exists in the catalog
    And at least 5 different tracks are used across the 12 levels

  @ui @AUD-07
  Scenario: The level's track plays in the mission
    Given a level with the track "ice"
    When the player chooses Launch
    Then the track "ice" plays

  @ui @AUD-08
  Scenario: Different levels can sound different
    Given level 1 and level 2 have different tracks
    When the player plays one and then the other
    Then the music changes

  @ui @AUD-09
  Scenario: Pause suspends all audio
    Given a mission with music and loops playing
    When the player pauses
    Then all audio is suspended
    When the player continues
    Then the music and the loops of the current state resume

  @ui @AUD-10
  Scenario: Volumes are separate and remembered
    When the player sets music to 0 and keeps effects on
    Then music is silent and effects still play
    And the settings are the same after a reload

  @ui @AUD-11
  Scenario: Missing audio does not break the game
    Given the audio files cannot be loaded
    When a mission is played
    Then it works normally with no visible error
```

### 12.14 Content integrity

```gherkin
@sim
Feature: Content integrity

  @CON-01
  Scenario: Every level is valid
    Then all 12 levels pass the level schema
    And each has text in both languages

  @CON-02
  Scenario: Every site meets its terrain rule
    Then every mineral and item site in every level meets its rule from section 6.1
    And all sites are at least 35 metres apart

  @CON-03
  Scenario: Every level provides what its minerals need
    Then each level with an underwater mineral provides turbines
    And each level with a buried mineral provides the laser
    And laser charge is at least twice the digging time of its buried minerals

  @CON-04
  Scenario: Every module exists and can be found
    Then every item references an existing module
    And every module appears in exactly one level

  @CON-05
  Scenario: Every item is reachable once the campaign is complete
    Then no item in the campaign is unreachable once all 12 levels are complete

  @CON-06
  Scenario: Text never mentions the rover or Roger
    Then no text in en.json or es.json mentions "rover" or "Roger"

  @CON-08
  Scenario: Every mineral kind is unique
    Then there are 12 mineral kinds, one for each planet
    And no two kinds share a shape or a color
    And every kind has a name and lore in both languages

  @CON-07
  Scenario: The reference pilot meets the balance rules
    Then it meets every rule in section 6.4
```

### 12.15 Module signals

The scenarios are in `frontend/features/signals.feature`, with the tags SIG-01 to SIG-14:

```gherkin
@sim
Feature: Module signals

  @SIG-01
  Scenario: A far module gives a weak signal with no position
    Given an uncollected item 150 metres from the lander
    When the player presses Q
    Then the module signal reads "weak"
    And the module signal gives no distance
    And the item is not located

  @SIG-02
  Scenario: A nearer module gives a strong signal with no position
    Given an uncollected item 70 metres from the lander
    When the player presses Q
    Then the module signal reads "strong"
    And the module signal gives no distance
    And the item is not located

  @SIG-03
  Scenario: A module in range is located for the whole mission
    Given an uncollected item 30 metres from the lander
    When the player presses Q
    And 10 seconds pass with no input
    Then the item is located 30 metres away
    And no beacon shows on the item

  @SIG-04
  Scenario: The Radar Array shows the direction of a far module
    Given an uncollected item 150 metres from a lander with the Radar Array
    When the player presses Q
    Then the module signal reads "weak"
    And the module signal gives its direction
    And the module signal gives no distance

  @SIG-05
  Scenario: A planet with no modules says so
    Given a mission on a level with no items
    Then the signal status is "none"

  @SIG-06
  Scenario: A planet whose module is in storage says so
    Given a mission on a level whose only item is already in storage
    Then the signal status is "recovered"

  @SIG-07
  Scenario: A module is announced before any pulse
    Given an uncollected item 150 metres from the lander
    Then the signal status is "unknown"
    And the module signal has no reading yet

  @SIG-08
  Scenario: A module in cargo is no longer a signal
    Given an uncollected item 2 metres from the lander
    When one step passes
    Then the signal status is "clear"

  @SIG-09
  Scenario: The radar message does not contradict a located module
    Given an uncollected item 30 metres from the lander
    When the player presses Q
    Then the radar message is "radarSignalLocated"

  @SIG-10
  Scenario: A located module wins the message over a far mineral
    Given an uncollected item 30 metres from the lander and a buried mineral 92 metres from it
    When the player presses Q
    Then the radar message is "radarSignalLocated"
    And the HUD still shows a buried mineral about 90 metres away

  @SIG-11
  Scenario: The HUD asks to dig on a located buried module
    Given a parked lander directly above a buried item it has the tool for
    When the player presses Q
    And 4 seconds pass with no input
    Then the prompt is "dig"

  @SIG-12
  Scenario: The HUD says when a tool is missing
    Given a parked lander directly above a buried item it has no tool for
    When the player presses Q
    And 4 seconds pass with no input
    Then the prompt is "signalNeedsTool"
    And the located item is marked as needing a tool

  @SIG-13
  Scenario: Collecting the last mineral recalls a module left behind
    Given a mineral 2 metres from the lander and an item 150 metres from it
    When one step passes
    Then the radar message is "escapeSignalLeft"

  @SIG-14
  Scenario: The radar is suggested when only a module is left to find
    Given an uncollected item 150 metres from the lander on a level with no buried minerals
    Then the prompt is "hopSignal"
```

### 12.16 Cinematics

```gherkin
@ui
Feature: Cinematics

  @CIN-01
  Scenario: The story draws its shots in 3D
    Given a new save and the cinematics on
    When the player presses Begin
    Then the 3D shot "intro-city" is drawn behind the story

  @CIN-02
  Scenario: Reduced motion keeps the drawn scenes
    Given the system prefers reduced motion
    And a new save and the cinematics on
    When the player presses Begin
    Then no 3D shot is drawn
    And the active scene is "city"

  @CIN-03
  Scenario: The congratulations screen leads into the credits
    Given level 12 has never been completed
    When level 12 is completed
    Then a congratulations screen is shown
    When the player presses Back to missions
    Then the credits roll
    And the ending cannot be skipped yet

  @CIN-04
  Scenario: The ending plays to the selector
    Given the ending is replayed
    When the false ending and the credits pass
    Then each line of the transmission shows in order
    And the overlay dissolves after the last shot
    And the level selector shows

  @CIN-05
  Scenario: The ending can be skipped
    Given the ending is replayed
    When the player presses Skip
    Then the level selector shows

  @CIN-06
  Scenario: The ending changes its music for the surprise
    Given the ending is replayed
    Then the music track is "farewell"
    When the false ending and the credits pass
    And the first line of the transmission passes
    Then the music track is "outro"
    When the player presses Skip
    Then the music track is "menu"

  @CIN-07
  Scenario Outline: Replay ending needs the last level
    Given a save where level 12 <state>
    Then the Replay ending control is <shown>

    Examples:
      | state             | shown     |
      | was completed     | shown     |
      | was not completed | not shown |

  @CIN-08
  Scenario: The transmission follows the language
    Given the language is Spanish and the ending is replayed
    When the false ending and the credits pass
    Then the transmission line 1 is in Spanish

  @CIN-09
  Scenario: The credits roll between the false ending and the transmission
    Given the ending is replayed
    When the false ending passes
    Then the credits roll
    And no line of the transmission shows
    When the credits pass
    Then the transmission line 1 shows
```

## 13. Unit tests

Scenarios cover behavior end to end. Unit tests cover the pure functions directly. Each area below needs its tests before its code.

| ID       | Module                                                                         | What to test                                                                                                                                                                                                                                                                                                                           |
| -------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-FLT    | `core/flight`                                                                  | Gravity, thrust, drag and wind integration. `impact` formula. Landing classification at each threshold boundary. Hop rules. In-water test at the boundary. Burn rates.                                                                                                                                                                 |
| T-TER    | `core/terrain`                                                                 | `height()` is deterministic per seed. `groundY` matches the local-frame mapping. `craterDepth` at center, edge and outside. Crater merge rule. Patch regeneration leaves `groundY` unchanged.                                                                                                                                          |
| T-ORB    | `core/orbit`                                                                   | Sphere collision. Field wrap on both axes. Spawn within limits. Same seed gives the same obstacles.                                                                                                                                                                                                                                    |
| T-TOOL   | `core/tools`                                                                   | Radar range and rounding. Cooldown. Detection state. Digging rate and charge. Exposure rule.                                                                                                                                                                                                                                           |
| T-MIS    | `core/mission`                                                                 | Every state transition, including illegal ones. Escape arming. Stranded timers, and their reset when conditions change. Event emission.                                                                                                                                                                                                |
| T-LOAD   | `meta/loadout`                                                                 | `applyLoadout` for each module and for stacking. No mutation of level data. 3-slot limit.                                                                                                                                                                                                                                              |
| T-PROG   | `meta/progress`                                                                | Unlocking. Tool unlocking. `commit` for each ending. Item removal. Mineral totals.                                                                                                                                                                                                                                                     |
| T-SCORE  | `meta/score`                                                                   | Formula, floors, boundaries. Stars. Best-result rules. Top 10 ordering and ties (older run stays ahead). Campaign total.                                                                                                                                                                                                               |
| T-ACH    | `meta/achievements`                                                            | Every achievement's true and false cases. Already-unlocked achievements stay unchanged.                                                                                                                                                                                                                                                |
| T-SAVE   | `app/persistence`                                                              | Parse, validate, partial recovery, migrations, tampering, unavailable storage.                                                                                                                                                                                                                                                         |
| T-CON    | `content`                                                                      | Schema and integrity rules of section 12.14.                                                                                                                                                                                                                                                                                           |
| T-I18N   | `i18n`                                                                         | Same keys, no empty values, interpolation variables match.                                                                                                                                                                                                                                                                             |
| T-INTRO  | `intro`                                                                        | Scene selection by paragraph. Seen flag rules.                                                                                                                                                                                                                                                                                         |
| T-AUDIO  | `app/audio`                                                                    | `cuesFor` for every event in section 9.4. Loops start and stop with their state. Warnings are rate-limited. Every level's track exists in the catalog.                                                                                                                                                                                 |
| T-ARCH   | Build                                                                          | ESLint import rules. `core` and `meta` build with no DOM types.                                                                                                                                                                                                                                                                        |
| T-VM     | `app/viewmodels`                                                               | Every viewmodel, from state to what the screen shows.                                                                                                                                                                                                                                                                                  |
| T-UI     | `ui`                                                                           | Each component with React Testing Library: what it shows for its props, and which callback each control calls.                                                                                                                                                                                                                         |
| T-LOOK   | `ui/styles.css`, `app/screens/StyleGuide.tsx`                                  | Every text and control pair of section 11.1 in both themes, `.night` equal to dark, fonts present and credited, no `100vh`, no `backdrop-filter`. The style guide shows every token, icon, world, achievement and `ui` component, stores nothing, and is absent from the production build.                                             |
| T-RENDER | `render` pure functions                                                        | Camera blend, fog curve, phase blending, color ramp. The bay's distance and the launch camera. The orbit attitude, with the lander's center on the collision sphere.                                                                                                                                                                   |
| T-LAUNCH | `content/launch`, `app`                                                        | The steps of the timeline at each boundary, on the full and the short launch. The timeline adds up to `DEPARTURE_TIME`. A restart plays the short one. Sounds and prompts follow the steps.                                                                                                                                            |
| T-CINEMA | `content/cinematics`, `render/calc/cinematic`, `render/models`, `app`, `intro` | A shot for every paragraph and line. The clock, fades and paths of a shot at their boundaries. The ship disappears at the end of the entry. The models of the ship and the wormhole. The ending's state machine, its montage and its music. The credits and the build settings they read. Its overlay and how `RootScreen` reaches it. |
| T-TEST   | `features/support`                                                             | Active scenario filter. Every active ID exists in a `.feature` file.                                                                                                                                                                                                                                                                   |

Coverage target: 90% lines in `core` and `meta`. No coverage target for meshes, materials and shaders in `render`.

## 14. Delivery stages

Do them in order. Each stage ends with a playable or testable result, and needs the Definition of Done in section 3.5. Start a stage only when the previous one is done. The owner may reorder stages 7 to 10.

### Stage 0: Repository foundation

**Goal:** an empty frontend with all quality gates working. Nothing is deployed yet.

- Create the monorepo from section 3.2 with npm workspaces. `infra/` holds only a readme.
- In `frontend`: Vite, React and TypeScript strict, pinned dependencies.
- ESLint with layer rules, Prettier, pre-commit hook, Vitest, React Testing Library, Cucumber, Playwright.
- `npm run ci`: typecheck, lint, unit tests, `@sim` scenarios, `@ui` scenarios, build. No GitHub workflow until there is a remote (D-16).
- Copy the scenarios to `frontend/features/`, add `active-scenarios.json`, `readme.md` and `CLAUDE.md` (working instructions from sections 3.5 to 3.7).
- Folder structure, empty layers, i18n setup, WebGL2 check.
- Do not add a license file (D-13).

**Done when:** `npm run ci` is green on a page showing the title in both languages. Scenarios: SET-02, SET-04. Tests: T-I18N, T-ARCH, T-TEST.

### Stage 1: Simulation core

**Goal:** the POC's rules as pure, tested code with no graphics.

- `MissionState`, `step`, seeded random, events, constants, fixture level, frozen test constants.
- `applyLoadout` with tool resolution and base values. Module effects arrive in Stage 4.
- Flight, landing, hopping, wind, water, turbines, terrain and craters, radar, laser, multiple minerals, escape, failure causes, orbit.
- Reference pilot, playing a fixture level in Node.

**Done when:** the pilot completes the fixture level in Node. Scenarios: ORB-01 to ORB-07, ORB-09 to ORB-11, FLT-_, WAT-01 to WAT-07, MIN-_, ESC-*. Tests: T-FLT, T-TER, T-ORB, T-TOOL, T-MIS.

### Stage 2: Rendering and vertical slice

**Goal:** a person can play one complete mission in the browser.

- Fixed-step loop with interpolation, input layer.
- Planet, ocean, atmosphere, terrain patch, water, stars.
- Lander, mothership, asteroids, pirates, crystals, explosion, ring, beacon, laser, shadow.
- Camera per state, phase blending from section 9.3.
- Mission HUD, pause, result screens with no meta-game.
- Terrain regeneration in a Worker or across frames.

**Done when:** Verdania's fixture is playable from departure to complete, performance budgets are met on the target device, and a person, not a script, has played it. Scenarios: INP-01 to INP-04, INP-06, INP-08 to INP-10.

### Stage 3: Levels and selector

**Goal:** all planets exist and unlock in order.

- `LevelConfig`, schema, world types, `bake-levels` tool.
- 12 level configs and their lore in both languages, with "rover" replaced.
- Level selector, dossier, briefing without loadout, next planet, congratulations.
- Save system v1 with validation.
- Settings screen with language, theme and Reset Progress. Later stages add player name (6), volumes and quality (8), and reduced flash (9).
- Liquids: acid and lava.

**Done when:** a player can go from level 1 to level 12. Scenarios: INP-07, LVL-01 to LVL-08, LVL-10, LVL-11, SAV-01 to SAV-03, SAV-06, SAV-07, SET-01, SET-03, CON-01, CON-02, CON-03, CON-06, WAT-08, WAT-09, WAT-10.

### Stage 4: Modules, cargo and storage

**Goal:** optional items, and the reason to go back.

- Module catalog, item sites, `requires`.
- Cargo and the commit rule, HUD cargo.
- Storage screen. All 12 mineral kinds from section 7.10, with models, names and lore in both languages.
- Tool unlocking across levels.
- Loadout in the briefing. `applyLoadout`.
- Hints on level cards.

**Done when:** collect an item, die and lose it, replay and keep it. Scenarios: ORB-08, STO-*, LOA-01 to LOA-06, LVL-09, SAV-04, CON-04, CON-05, CON-08.

### Stage 5: Balance

**Goal:** the campaign's difficulty curve is deliberate.

- Calibrate fuel, battery, laser, wind, orbit values and par times with the reference pilot, then with human playtests.
- Balance suite in CI (section 6.4).
- Write the briefing tips.

**Done when:** CON-07 and LOA-07 pass, and a person who has not seen the game finishes levels 1 to 3 without help. Record the results in the decision log.

### Stage 6: Score, leaderboard and achievements

**Goal:** a reason to replay beyond items.

- Score, stars, result breakdown, records.
- Leaderboard screen stored in the save, player name.
- Achievements, toasts, achievements screen.

**Done when:** scenarios SCO-_, ACH-_ and SAV-05 pass.

### Stage 7: Story intro

**Goal:** the opening from the 2D game.

- Port scenes, ship, stars and CSS. Timeline config. Controller. Music and mute. Replay.
- Add a closing story beat for the congratulations screen.

**Done when:** scenarios INT-* pass, and it has been watched start to end in both languages.

### Stage 8: Audio and polish

**Goal:** game feel.

- Audio director and `cuesFor`. All sound effects and loops in section 9.4. Volume settings.
- Select and license the music tracks. Assign one to each level. Credits for every asset.
- Visual polish per world.
- Graphics quality setting with automatic default.

**Done when:** scenarios AUD-* pass, a full playthrough has music and sound everywhere, every file is in `CREDITS.md`, and no performance budget regresses.

### Stage 9: Accessibility, touch and browsers

**Goal:** works for more people and devices.

- Section 10.3 audit. Reduced flash. Keyboard navigation in all menus.
- Touch controls.
- Test on all browsers in section 10.5.

**Done when:** INP-05 and SET-05 pass, and the audit findings are closed.

### Stage 9.5: Menu redesign

**Goal:** the look of section 11.1. No rule of the game changes (D-37).

- Tokens, fonts and the `.night` scope.
- `Stars`, `PlanetOrb`, `AchievementShield`, `Icon`.
- Level selector, with the campaign summary and route.
- Achievement tiers, screen, toast and result row.
- Settings, storage, leaderboard, dossier and briefing.
- Pause, result, controls help, and the landscape rules.
- The style guide and its rules (section 11.2).

**Done when:** T-LOOK and the new T-UI and T-VM tests pass, `npm run ci` passes, and both themes, both languages and a 390 by 844 viewport have been looked at. The owner's visual approval closes it, before the merge into `main`.

### Stage 9.6: Module signals

**Goal:** the player always knows whether a planet holds a module, and can trace one with the radar (section 7.3, D-44).

- Signal readings, located items and the signal status.
- The HUD line for them, the radar messages and prompts, and the pitch of the ping.
- The beacon of an item in its own color, and the radar ring at the mission's radius.

**Done when:** SIG-01 to SIG-14 pass, `npm run ci` passes, and a mission has been looked at on a real level.

### Stage 9.7: Launch from the bay

**Goal:** a mission starts inside the mothership, and the lander flies through orbit lying down (section 5.1, D-45, D-46).

- The launch timeline, its prompts and its sounds.
- The bay: walls, cradle, door and signal. It replaces the outside of the ship in a mission.
- The lander's orbit attitude, and the launch camera.
- A short launch on restart, and a mission clock that starts with `ORBIT`.

**Done when:** T-LAUNCH passes, `npm run ci` passes, and the owner has looked at a launch and at orbit on a real level.

### Stage 9.8: 3D cinematics

**Goal:** the intro and the ending play in 3D, and the ending opens the way to a farther region (section 8, D-47, D-48). The new planets of that region are not part of this stage.

- The cinematic player, and its loading on demand.
- The outside of the mothership, the city, the deep-sleep chamber and the wormhole.
- The shots of the intro over the fallback of SVG scenes.
- The false ending with its montage, the credits, the transmission, the entry into the wormhole and Replay ending.
- The `farewell` and `outro` tracks and the `transmission` and `wormhole` cues.

**Done when:** scenarios CIN-* and T-CINEMA pass, `npm run ci` passes, no performance budget regresses, and the owner has watched both with sound, in both languages.

### Stage 10: Release

**Goal:** public version 1.0. This is the stage where `infra` gets built.

- In `infra/`: a CDK stack with a private S3 bucket, a CloudFront distribution on a subdomain, its DNS records, security headers and a CSP (D-15). It uses a hosted zone and a wildcard certificate that already exist, and creates neither.
- In `.github/workflows/`: publish `frontend/dist/` on every new commit on `main` in the remote, once CI passes (D-33).
- Readme, credits. Choose and add the license if it is decided by then (D-13).
- Full regression playthrough of all 12 levels by a person.

**Done when:** the game is live and every scenario passes on the production build.

## 15. Decisions

### Decisions made

| ID   | Decision                                                                                                                                                                                                                                                                                                    | Reason                                                                                                                                                                                                                                                                                                                                                        |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Turbines switch automatically, with no mode key                                                                                                                                                                                                                                                             | The POC worked this way and it plays well. The 2D game's `m` key adds a step without adding a choice.                                                                                                                                                                                                                                                         |
| D-02 | Fixed level layouts, not random per run                                                                                                                                                                                                                                                                     | Learnable levels, fair scores and provable solvability. The POC's random placement was only for testing variety.                                                                                                                                                                                                                                              |
| D-03 | Modules are permanent, found once, with 3 loadout slots, and stack                                                                                                                                                                                                                                          | Permanent items match "go back for it", and slots create the choice. Consumables would mean grinding the same level for supplies.                                                                                                                                                                                                                             |
| D-04 | 3 HP, plus modules                                                                                                                                                                                                                                                                                          | Validated in the POC.                                                                                                                                                                                                                                                                                                                                         |
| D-05 | Progress, scores and the leaderboard are stored in `localStorage`, with no backend                                                                                                                                                                                                                          | Owner's decision.                                                                                                                                                                                                                                                                                                                                             |
| D-06 | Minerals have no use beyond being required to complete a level, and there are many kinds with different shapes and colors                                                                                                                                                                                   | Owner's decision.                                                                                                                                                                                                                                                                                                                                             |
| D-07 | Every level has music, which may vary between levels, plus sound effects for all key events                                                                                                                                                                                                                 | Owner's decision.                                                                                                                                                                                                                                                                                                                                             |
| D-08 | Replaced by D-47. The intro stayed 2D (SVG and CSS)                                                                                                                                                                                                                                                         | It already existed, looked good and matched "as in the original".                                                                                                                                                                                                                                                                                             |
| D-10 | Fuel starts counting at descent, and orbit is free                                                                                                                                                                                                                                                          | Validated in the POC. Orbit is about dodging, and the planet is about fuel.                                                                                                                                                                                                                                                                                   |
| D-09 | There is no character named Roger                                                                                                                                                                                                                                                                           | Owner's decision. The lander is "the lander", and the player is "you".                                                                                                                                                                                                                                                                                        |
| D-11 | Radar is free, and the laser is the limited resource                                                                                                                                                                                                                                                        | Radar exists to make the laser worth aiming. The owner stated that relationship directly.                                                                                                                                                                                                                                                                     |
| D-12 | Monorepo with `frontend` and `infra` workspaces. Frontend is built first, and infra in Stage 10                                                                                                                                                                                                             | Owner's decision.                                                                                                                                                                                                                                                                                                                                             |
| D-14 | Score is the main metric, and best time is kept per level                                                                                                                                                                                                                                                   | The 2D game's only goal was best time, and this game asks for a points board.                                                                                                                                                                                                                                                                                 |
| D-15 | Hosting is a private S3 bucket behind CloudFront on a subdomain, with an existing hosted zone and wildcard certificate. The infrastructure is AWS CDK and is deployed only from a local machine. Its AWS values and the subdomain live only in `infra/.env`, and Claude neither reads that file nor deploys | Owner's decision on 2026-11-05. The stack is this repo's own, modeled on the arcade monorepo's, whose shared package this repo cannot import.                                                                                                                                                                                                                 |
| D-16 | The repository is local for now, and `npm run ci` is the gate. The owner adds the remote                                                                                                                                                                                                                    | Owner's decision. The workflow of D-33 exists before the remote, and so has not run yet.                                                                                                                                                                                                                                                                      |
| D-33 | Every new commit on `main` in the remote publishes the frontend, by merge or push, once `npm run ci` passes. The workflow never touches the infrastructure. It reads its AWS keys, region, bucket and distribution from GitHub secrets                                                                      | Owner's decision on 2026-11-05. A workflow cannot read a `.env` that is not in the repository, so these secrets are the one place outside `.env` that holds such values.                                                                                                                                                                                      |
| D-34 | Only hashed files under `assets/` are cached as immutable. Everything else revalidates on each load                                                                                                                                                                                                         | A new deployment must reach players at once, and the music and sound files keep their names between builds.                                                                                                                                                                                                                                                   |
| D-36 | The CSP allows no `eval`, and `zod` runs in its `jitless` mode                                                                                                                                                                                                                                              | `zod` otherwise tries `new Function` to compile its checks, and the browser reports each refusal. Its checks run only when loading saves and level data, so the slower mode costs nothing a player would notice.                                                                                                                                              |
| D-35 | A path that does not exist gets `index.html` with status 404, not 200                                                                                                                                                                                                                                       | The game has no routes, so a 200 would answer a missing sound or script with a page, and hide the fault. A mistyped address still opens the game.                                                                                                                                                                                                             |
| D-17 | Tests are locked, and scenarios activate through a manifest (section 3.6)                                                                                                                                                                                                                                   | Owner's rule, also used in the arcade monorepo. Copying all scenarios in Stage 0 would otherwise leave `main` red.                                                                                                                                                                                                                                            |
| D-18 | `@sim` scenarios and unit tests use frozen constants                                                                                                                                                                                                                                                        | Stage 5 can retune values without changing tests.                                                                                                                                                                                                                                                                                                             |
| D-19 | `core` receives resolved `MissionParams` instead of a module list                                                                                                                                                                                                                                           | `core` may not import `meta`, where `applyLoadout` lives.                                                                                                                                                                                                                                                                                                     |
| D-20 | `ui` is purely presentational, and containers in `app/screens` connect it (section 3.7)                                                                                                                                                                                                                     | Makes components testable alone and keeps the layer rules strict.                                                                                                                                                                                                                                                                                             |
| D-21 | `@ui` scenarios run on a development build, except SET-05                                                                                                                                                                                                                                                   | Production builds have no debug API, by section 10.4, and the scenarios need one to set up a mission.                                                                                                                                                                                                                                                         |
| D-22 | The level selector's top bar also has the language switch, besides Settings                                                                                                                                                                                                                                 | The language is the first thing a new player may need, before any menu.                                                                                                                                                                                                                                                                                       |
| D-23 | Fuel, par times and the extra rules of section 6.4 come from the reference pilot, and human playtests may still change them                                                                                                                                                                                 | The pilot gives a repeatable measure, but it is not a person. The human playtest of Stage 5 is still pending.                                                                                                                                                                                                                                                 |
| D-24 | The pixel ratio is capped at 1 until the quality setting of Stage 8                                                                                                                                                                                                                                         | Frame rate on Terminus followed the pixel count, and this alone brought the 1% lows within budget. High-density screens look softer for now.                                                                                                                                                                                                                  |
| D-25 | Stage 5 merged and Stage 6 started with the human playtest of levels 1 to 3 and the integrated-graphics measurement still pending                                                                                                                                                                           | Owner's decision on 2026-11-05: no other person is available to play for now. Both remain open, and the full playthrough of Stage 10 is the latest they can happen.                                                                                                                                                                                           |
| D-26 | Score weights and achievement thresholds live in `content/`, not in `core/constants.ts`                                                                                                                                                                                                                     | They are not simulation values, `meta` can read `content` directly, and adding them to `GameConstants` would force a change to the frozen test constants.                                                                                                                                                                                                     |
| D-27 | Under Playwright's `--mode e2e`, the intro does not open by itself unless a scenario asks for it through `window.__e2eAutoIntro`                                                                                                                                                                            | The scenarios of earlier stages start from a new save and test what lies behind the intro. Their steps are locked, and an overlay on every one of them would test nothing new. Other builds always open it.                                                                                                                                                   |
| D-28 | The game's music and sound effects are original, generated by `tools/make-audio.ts` and committed as WAV files                                                                                                                                                                                              | No outside license to track, no download, and loops that close without a gap. Each file keeps its name, so a licensed recording can replace it later with an entry in `CREDITS.md`. Nobody has judged by ear how they sound yet.                                                                                                                              |
| D-30 | Focus trapping lives in one function in `app`, not in each dialog                                                                                                                                                                                                                                           | `ui` components may only hold local UI state (section 3.7), and there are nine dialogs. They all keep `role="dialog"` and `aria-modal`, which is what the function reads.                                                                                                                                                                                     |
| D-31 | Touch also gets pause and boost buttons, beyond the list in section 5.7                                                                                                                                                                                                                                     | A touch player has no `Esc` or `Shift`, so orbit's boost and the pause menu would be out of reach.                                                                                                                                                                                                                                                            |
| D-37 | The menu redesign is Stage 9.5, before the release, with no other stage renumbered                                                                                                                                                                                                                          | Owner's decision on 2026-11-05. Stage numbers appear in the scenario manifest and in earlier decisions.                                                                                                                                                                                                                                                       |
| D-38 | The three fonts are self-hosted from `ui/fonts/`, not `public/`, about 92 KB in all                                                                                                                                                                                                                         | Owner's decision on 2026-11-05. The CSP allows only `font-src 'self'`. Hashed files can be cached as immutable (D-34), and fonts do not count toward the JS budget.                                                                                                                                                                                           |
| D-39 | Pause, result and controls help are always dark                                                                                                                                                                                                                                                             | Owner's decision on 2026-11-05. They lie over the mission, as they did before with fixed colors. The `.night` class gives them the dark tokens, instead of those fixed colors.                                                                                                                                                                                |
| D-40 | Orbs replace the emoji on screen, and `icon` stays in the views                                                                                                                                                                                                                                             | Owner's decision on 2026-11-05. Tests read `icon`, and removing it would gain nothing.                                                                                                                                                                                                                                                                        |
| D-41 | Labels and values are separate only in the result, leaderboard and dossier. On level cards and in the briefing they are one line. `Stars` keeps its text hidden                                                                                                                                             | Owner's decision on 2026-11-05, who approved changing the tests of those three screens. A lone number on a level card would fail the scenario that no numeric id is visible.                                                                                                                                                                                  |
| D-42 | `ui` reads an achievement's tier and a module's family from `content`, and the score viewmodel only adds the counts per tier                                                                                                                                                                                | `ui` may import `content` (section 3.3), and it is data, not a calculation. It leaves `ToastView` and the summary as they are.                                                                                                                                                                                                                                |
| D-43 | The visual reference is a development-only page that draws the real components, not a document with values or pictures, and proposal exports are not kept                                                                                                                                                   | Owner's decision on 2026-11-06. A copy of the values or a screenshot drifts from the code with no one noticing, and a page of real components cannot. T-LOOK makes it complete.                                                                                                                                                                               |
| D-44 | A radar pulse reads modules in three levels (weak, strong, located), with no distance or direction until located. `RADAR_STRONG_SIGNAL` is a separate export of `core/constants.ts`, and the new state and view fields for items are optional                                                               | Owner's decision on 2026-11-06, who chose three levels over a yes or no signal: from the landing point, 9 of 12 items are out of radar range, and a hot-or-cold reading makes the search a choice that spends fuel. Keeping these apart leaves the frozen constants and the locked fixtures as they are. The 100 m value is a first estimate until playtests. |
| D-45 | A restart plays only the exit of the launch, and the mission clock starts with `ORBIT`                                                                                                                                                                                                                      | Owner's decision on 2026-11-06, who approved changing the test that counted the clock from `DEPARTURE`. A player restarts often, and 7 s each time would wear. Counting the launch would then reward restarting.                                                                                                                                              |
| D-46 | The launch's timings live in `content/launch.ts`, not in `core`, which only knows `DEPARTURE_TIME`. `TEST_CONSTANTS.DEPARTURE_TIME` stays 3                                                                                                                                                                 | Nothing in `core` depends on the steps, and a new field of `GameConstants` would change the frozen constants. ORB-01 still checks what it tests, that the phase changes at `DEPARTURE_TIME`. T-LAUNCH checks that the real value matches the timeline.                                                                                                        |
| D-47 | The intro and the ending are 3D, drawn by `render/cinematics/` and loaded on demand. The SVG scenes stay as the fallback, and the 3D drawing is off under `--mode e2e` unless a scenario asks for it                                                                                                        | Owner's decision on 2026-11-06, which replaces D-08. The fallback keeps the story for reduced motion, for machines without WebGL 2 and during the load, and keeps the intro's existing tests true. A controlled clock would draw every frame of a long story on a software renderer.                                                                          |
| D-48 | The ending opens with a false ending, and only then the transmission. The Back to missions button leads into it, and never past it                                                                                                                                                                          | Owner's decision on 2026-11-06. The player should believe that the game has ended, so that the message is a surprise.                                                                                                                                                                                                                                         |
| D-49 | The intro's narration is a transmission from Central Command, in the box of the ending. The SVG scenes never show while the 3D code loads                                                                                                                                                                   | Owner's decision on 2026-11-06, because the text was hard to read over the shots and the old art should not be seen. The SVG scenes stay for reduced motion and for a failed build, and the intro's locked tests still read them.                                                                                                                             |
| D-50 | The congratulations come from Central Command in the box, over the approach, and say that it was not too late. They move on by themselves, 2 s of pause go by, and "Wait…" interrupts. The Earth shot leaves the ending                                                                                     | Owner's decision on 2026-11-06, for the tone of an apparent success that something new suddenly breaks. Everything stays on the lander and the ship until the interruption, which replaces the earlier opening line.                                                                                                                                          |
| D-51 | The false ending is a montage of the lander's return, Earth and the city lighting up again, over its own warm track. Credits roll over black, and only after 3 s of silence does "Wait…" interrupt. The author, the site and the repository of the credits come from the build's settings                   | Owner's decision on 2026-11-09, to make the closure believable before the surprise. A new track marks the new mission. The credits' values stay out of source, as D-15 asks of names and domains, and the workflow passes them from repository variables.                                                                                                     |
| D-29 | The automatic default of the quality setting only picks Low or Medium, and only on a first load with no save. It does not run under `--mode e2e`                                                                                                                                                            | High raises the pixel ratio above 1, which is what broke the 1% lows in section 10.1, so it stays the player's choice. Scenarios need a stable setting.                                                                                                                                                                                                       |

### Open decisions, with the default used in this spec

The spec works as written with these defaults. Changing one later has the impact noted.

| ID   | Question       | Default                                                                                                                     | Impact of changing                    |
| ---- | -------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| D-13 | Which license? | Undefined for now, by the owner's decision. No license file, and audio assets must be licensed for use in a game regardless | Decide before making the repo public. |

## 16. What to port

Copy the POC into the new repo as `reference/poc/` for Stages 1 and 2, and delete it after Stage 2.

| From    | Path                                                                                                             | Use for                                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| POC     | `src/main.js`, `updateFlight`, `updateTools`, `checkMinerals`, `explode`                                         | Rules in `core`. Rewrite as pure TypeScript, do not copy structure                                                      |
| POC     | `src/planet.js`                                                                                                  | Height function, color ramp, tangent frame, craters, terrain patch, site search                                         |
| POC     | `src/models.js`                                                                                                  | Lander, ship, pirates, crystal, asteroids, fireball. "Roger" appears in POC code and text, and must not be carried over |
| POC     | `spec.md`                                                                                                        | History of the rules                                                                                                    |
| POC     | `tools/reference-pilot.js`                                                                                       | Starting point for the reference pilot in section 6.4. It plays one mission through the POC's `window.dbg`              |
| 2D game | `jesus9ias/arcade`, `space-explorer/spec.md`                                                                     | Reference for pause, dossier and level rules                                                                            |
| 2D game | `frontend/src/components/IntroSequence.tsx`, `IntroScene.tsx`, `IntroScenes.tsx`, `IntroShip.tsx`, `useIntro.ts` | Intro                                                                                                                   |
| 2D game | `frontend/src/lib/constants/intro.ts` and the intro CSS in `global.css`                                          | Timeline, timing and motion                                                                                             |
| 2D game | `frontend/src/i18n/en.json`, `es.json`                                                                           | Story and 12 planets' lore, replacing "rover"                                                                           |
| 2D game | `frontend/src/lib/levels/`                                                                                       | `massEarths`, sky colors, level identity                                                                                |
| 2D game | `frontend/public/audio/intro.mp3`, `CREDITS.md`                                                                  | Intro music and attribution                                                                                             |
| 2D game | `frontend/src/components/LevelSelectScreen.tsx`, `PlanetInfoModal.tsx`, `TouchControls.tsx`                      | Starting point for those screens                                                                                        |

## 17. Lessons from the POC

Each of these cost a debugging session. The scenarios named here exist so they do not return.

| Lesson                                                                                                                | Guarded by                  |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| A hard position clamp feels like a stuck key. Players read it as an input bug, not a boundary.                        | ORB-03                      |
| Held keys survive losing window focus unless they are released explicitly.                                            | INP-01                      |
| Holding the brake through touchdown bounces the lander unless a hop needs a fresh press.                              | FLT-12                      |
| Checking the escape altitude from the first frame ends the mission on entry.                                          | ESC-04                      |
| Any change to gravity, escape altitude or burn rate can make a level unwinnable.                                      | CON-07                      |
| A hit that blinks the model can hide it during the explosion on the same frame. Blink state must be reset on explode. | ESC-09, with a render check |
| Fog hides stars unless their material turns fog off.                                                                  | Stage 2 visual check        |
| Transparent terrain and water overdraw other transparent objects unless render order is explicit.                     | Section 9.3                 |
| The camera needs to clear hills, or a slope hides the lander.                                                         | Section 9.3                 |
| Hidden browser panes run at about 1 fps, so real-time tests through them are meaningless. Test through `step()`.      | Section 3.4                 |
| Flat shading shows triangles on large surfaces. It suits hard objects, not planets.                                   | Section 9.1                 |
