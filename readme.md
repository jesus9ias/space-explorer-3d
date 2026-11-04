# Space Explorer 3D

A physics-based mission game for the browser. Fly a lander through orbit, descend to distant planets, recover minerals and climb back out. The full design is in [spec.md](spec.md).

## Setup

You need Node 24.

```bash
npm install
npx playwright install chromium
```

## Commands

Run these from the repository root:

```bash
npm run dev
```

```bash
npm run ci
```

`npm run ci` is the full quality gate. See [CLAUDE.md](CLAUDE.md) for the other commands and the working rules.

## Structure

- `frontend/`: the game.
- `infra/`: hosting as code, built in Stage 10.
- `spec.md`: the source of truth for behavior and design.
