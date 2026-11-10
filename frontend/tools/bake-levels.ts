import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BakedLevel } from '../src/content/levels/baked-sites';
import { LEVEL_DEFINITIONS, type LevelDefinition } from '../src/content/levels/definitions';
import type { LevelConfig, SiteType } from '../src/content/types';
import { COMBAT } from '../src/core/constants';
import { nextRandom } from '../src/core/random';
import { groundY, seaHeight } from '../src/core/terrain/terrain';
import { fitsTerrain, landingFits, sitesAreApart } from './check-sites';

const LANDING_ATTEMPTS = 4000;
const SITE_ATTEMPTS = 200;
const ROUNDING = 100;
const FAR_FRACTION = 0.7;
const NEAR_FRACTION = 0.4;
const HIGH_ABOVE_SEA = 12;

const round = (value: number) => Math.round(value * ROUNDING) / ROUNDING;

/** Hardest first, so that a level that cannot fit fails early. */
const SITE_ORDER: SiteType[] = ['underwater', 'buried', 'surface', 'carried'];

const GUARD_MIN = 6;
const DRY_ABOVE_SEA = 1;
const INTERCEPTOR_SPREAD = 60;
const INTERCEPTOR_LOW = 150;
const INTERCEPTOR_HIGH = 550;

type Random = () => number;
type BakedAlien = NonNullable<BakedLevel['aliens']>[number];

function placeGuard(
  kind: 'sentinel' | 'drone',
  site: { x: number; z: number },
  level: LevelConfig,
  seaY: number,
  random: Random,
): { x: number; z: number } | null {
  // A drone circles the site itself (spec 18.5).
  if (kind === 'drone') return { x: site.x, z: site.z };
  for (let tries = 0; tries < SITE_ATTEMPTS; tries++) {
    const angle = random() * Math.PI * 2;
    const distance = GUARD_MIN + random() * (COMBAT.ALIEN_GUARD_RADIUS - GUARD_MIN);
    const x = round(site.x + Math.cos(angle) * distance);
    const z = round(site.z + Math.sin(angle) * distance);
    if (Math.hypot(x - site.x, z - site.z) > COMBAT.ALIEN_GUARD_RADIUS) continue;
    if (groundY(level, [], x, z) > seaY + DRY_ABOVE_SEA) return { x, z };
  }
  return null;
}

/** Carriers on their minerals, the relic's alien on its own post, guards and interceptors. */
function placeAliens(
  definition: LevelDefinition,
  level: LevelConfig,
  seaY: number,
  minerals: BakedLevel['minerals'],
  items: BakedLevel['items'],
  random: Random,
): BakedAlien[] | null {
  const plan = definition.xaugork;
  if (!plan) return [];
  const aliens: BakedAlien[] = [];
  minerals.forEach((site, index) => {
    if (site.type === 'carried')
      aliens.push({ kind: 'carrier', x: site.x, z: site.z, holds: index });
  });

  let sentinels = plan.sentinels;
  let drones = plan.drones;
  if (plan.relic) {
    const [nearest, farthest] = definition.siteRange;
    let post: { x: number; z: number } | null = null;
    for (let tries = 0; tries < SITE_ATTEMPTS && !post; tries++) {
      const angle = random() * Math.PI * 2;
      const distance = nearest + random() * (farthest - nearest);
      const x = round(Math.cos(angle) * distance);
      const z = round(Math.sin(angle) * distance);
      if (Math.hypot(x, z) < nearest || Math.hypot(x, z) > farthest) continue;
      const candidate = { x, z };
      const fits =
        fitsTerrain('surface', groundY(level, [], x, z), seaY) &&
        [...minerals, ...items].every((site) => sitesAreApart(site, candidate));
      if (fits) post = candidate;
    }
    if (!post) return null;
    aliens.push({ kind: plan.relic.kind, ...post, relic: true });
    if (plan.relic.kind === 'sentinel') sentinels -= 1;
    else drones -= 1;
  }

  const guards: ('sentinel' | 'drone')[] = [
    ...Array.from({ length: sentinels }, () => 'sentinel' as const),
    ...Array.from({ length: drones }, () => 'drone' as const),
  ];
  let next = 0;
  for (const kind of guards) {
    let placed = false;
    for (let offset = 0; offset < minerals.length && !placed; offset++) {
      const index = (next + offset) % minerals.length;
      const spot = placeGuard(kind, minerals[index]!, level, seaY, random);
      if (spot) {
        aliens.push({ kind, ...spot, guards: index });
        next = index + 1;
        placed = true;
      }
    }
    if (!placed) return null;
  }

  for (let i = 0; i < plan.interceptors; i++) {
    const angle = random() * Math.PI * 2;
    const distance = random() * INTERCEPTOR_SPREAD;
    aliens.push({
      kind: 'interceptor',
      x: round(Math.cos(angle) * distance),
      z: round(Math.sin(angle) * distance),
      y: round(INTERCEPTOR_LOW + random() * (INTERCEPTOR_HIGH - INTERCEPTOR_LOW)),
    });
  }
  return aliens;
}

/** Searches a level's terrain for a landing point and its sites. The same input gives the same result. */
export function bakeLevel(definition: LevelDefinition): BakedLevel {
  const rng = { state: definition.seed * 7919 + 1 };
  const random = () => nextRandom(rng);
  const wanted = SITE_ORDER.flatMap((type) =>
    Array.from({ length: definition.counts[type] ?? 0 }, () => type),
  );
  const [nearest, farthest] = definition.siteRange;

  for (let attempt = 0; attempt < LANDING_ATTEMPTS; attempt++) {
    const landingDir: [number, number, number] = [
      round(random() - 0.5),
      round(random() - 0.5),
      round(random() - 0.5),
    ];
    if (Math.hypot(...landingDir) < 0.1) continue;

    const level = { ...definition, landingDir, minerals: [], items: [] } as LevelConfig;
    const seaY = seaHeight(level);
    if (!landingFits(groundY(level, [], 0, 0), seaY)) continue;

    const minerals: BakedLevel['minerals'] = [];
    for (const type of wanted) {
      for (let tries = 0; tries < SITE_ATTEMPTS; tries++) {
        const angle = random() * Math.PI * 2;
        const distance = nearest + random() * (farthest - nearest);
        const x = round(Math.cos(angle) * distance);
        const z = round(Math.sin(angle) * distance);
        // Rounding can move a site just out of the range.
        if (Math.hypot(x, z) < nearest || Math.hypot(x, z) > farthest) continue;
        const candidate = { type, x, z };
        const fits = fitsTerrain(type, groundY(level, [], x, z), seaY);
        if (fits && minerals.every((site) => sitesAreApart(site, candidate))) {
          minerals.push(candidate);
          break;
        }
      }
    }
    if (minerals.length !== wanted.length) continue;

    // Items come after the aliens, so that adding one moves no mineral and no alien (spec 18.7).
    // A level without aliens draws nothing for them, so Region I is baked as before.
    const aliens = placeAliens(definition, level, seaY, minerals, [], random);
    if (!aliens) continue;
    const grounded = aliens.filter((alien) => alien.kind !== 'interceptor');
    const items: BakedLevel['items'] = [];
    for (const placement of definition.itemPlacements) {
      const near =
        placement.prefer === 'far' ? nearest + (farthest - nearest) * FAR_FRACTION : nearest;
      const far =
        placement.prefer === 'near' ? nearest + (farthest - nearest) * NEAR_FRACTION : farthest;
      for (let tries = 0; tries < SITE_ATTEMPTS; tries++) {
        const angle = random() * Math.PI * 2;
        const distance = near + random() * (far - near);
        const x = round(Math.cos(angle) * distance);
        const z = round(Math.sin(angle) * distance);
        if (Math.hypot(x, z) < nearest || Math.hypot(x, z) > farthest) continue;
        const y = groundY(level, [], x, z);
        const candidate = { type: placement.type, x, z };
        const fits =
          fitsTerrain(placement.type, y, seaY) &&
          (placement.prefer !== 'high' || y > seaY + HIGH_ABOVE_SEA) &&
          [...minerals, ...items, ...grounded].every((site) => sitesAreApart(site, candidate));
        if (fits) {
          items.push({ x, z });
          break;
        }
      }
    }
    if (items.length !== definition.itemPlacements.length) continue;
    return { landingDir, minerals, items, aliens };
  }
  throw new Error(`Could not place the sites of ${definition.slug}`);
}

function writeBakedSites(): void {
  const baked = Object.fromEntries(
    LEVEL_DEFINITIONS.map((level) => [level.slug, bakeLevel(level)]),
  );
  const file = resolve(import.meta.dirname, '../src/content/levels/baked-sites.ts');
  writeFileSync(
    file,
    `import type { AlienKind, SiteType } from '../types';

export interface BakedAlien {
  kind: AlienKind;
  x: number;
  z: number;
  y?: number;
  /** The index of the mineral it guards, or of the one a carrier holds. */
  guards?: number;
  holds?: number;
  relic?: true;
}

export interface BakedLevel {
  landingDir: [number, number, number];
  minerals: { type: SiteType; x: number; z: number }[];
  items: { x: number; z: number }[];
  aliens?: BakedAlien[];
}

// Written by tools/bake-levels.ts. Do not edit by hand.
export const BAKED_SITES: Record<string, BakedLevel> = ${JSON.stringify(baked, null, 2)};
`,
  );
  console.log(`Baked ${Object.keys(baked).length} levels`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeBakedSites();
