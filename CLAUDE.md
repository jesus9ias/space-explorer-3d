# Working instructions

`spec.md` is the source of truth. Read the sections that apply before acting. If a change contradicts the spec, update the spec first, then the code.

## Rules that are easy to break

- **Tests are locked.** Never change an existing test without telling the owner first. This covers `.feature` files, step definitions, unit tests, fixtures and frozen constants. If a test looks wrong or blocks the work, stop and report it.
- **Tests first.** A `test:` commit with failing tests, then a `feat:` commit that makes them pass. Tests the spec defines can be created without asking. Report any other new test (spec 3.6).
- **Stages.** Work follows the stages in spec section 14. Moving on to the next stage needs the owner's authorization. Activate a stage's scenarios in `frontend/features/active-scenarios.json`, never by editing a `.feature` file.
- **Layers.** Follow the import table in spec 3.3. ESLint enforces it, and `frontend/tools/__tests__/architecture.test.ts` tests the rules.
- **Presentation.** `ui` and `intro` take everything through props and callbacks. `app/screens` connects them to state (spec 3.7).
- **Look.** Before changing a menu, read spec 11.2 and open `/?styleguide` on the development server. Design proposals are a reference, not code to paste.
- **No game rules** in `render` or `ui`. **No magic numbers:** gameplay values live in `core/constants.ts` or level data.
- **Text.** English in code and in the spec. All player-facing text comes from i18n, and `en.json` and `es.json` always have the same keys.
- **Git.** Work on feature branches. `main` must pass `npm run ci`. The repository is local for now, so do not add a remote or push (D-16).
- **AWS.** Never read a `.env` file, and never run a deployment, `cdk` against an account or the `aws` CLI. The owner does these. Domains, account values and keys never go in source or docs (D-15). `.claude/settings.json` denies the usual commands, but it cannot catch every spelling, so this rule still applies.

## Commands

Run these from the repository root:

| Command | What it does |
|---|---|
| `npm run ci` | The full gate: typecheck, lint, format check, unit tests, `@sim` scenarios, build and `@ui` scenarios |
| `npm run dev` | Development server |
| `npm test` | Unit and component tests |
| `npm run test:sim` | Active `@sim` scenarios |
| `npm run test:ui` | Build, then active `@ui` scenarios |
| `npm run bake -w frontend` | Search each level's terrain for its sites, and rewrite `src/content/levels/baked-sites.ts` |
| `npm run audio -w frontend` | Rewrite the generated music, sound effects and `public/audio/CREDITS.md` |
| `npm test -w infra` | Test the stack and the workflow with made-up values. Needs a frontend build for the CSP test |

Measure performance only in a visible window. Hidden tabs throttle `requestAnimationFrame` and give meaningless numbers.
