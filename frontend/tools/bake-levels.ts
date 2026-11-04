import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BakedLevel } from '../src/content/levels/baked-sites';
import { LEVEL_DEFINITIONS, type LevelDefinition } from '../src/content/levels/definitions';
import type { LevelConfig, SiteType } from '../src/content/types';
import { nextRandom } from '../src/core/random';
import { groundY, seaHeight } from '../src/core/terrain/terrain';
import { fitsTerrain, landingFits, sitesAreApart } from './check-sites';

const LANDING_ATTEMPTS = 4000;
const SITE_ATTEMPTS = 200;
const ROUNDING = 100;
const FAR_FRACTION = 0.7;
const HIGH_ABOVE_SEA = 12;

const round = (value: number) => Math.round(value * ROUNDING) / ROUNDING;

/** Hardest first, so that a level that cannot fit fails early. */
const SITE_ORDER: SiteType[] = ['underwater', 'buried', 'surface'];

/** Searches a level's terrain for a landing point and its sites. The same input gives the same result. */
export function bakeLevel(definition: LevelDefinition): BakedLevel {
  const rng = { state: definition.seed * 7919 + 1 };
  const random = () => nextRandom(rng);
  const wanted = SITE_ORDER.flatMap((type) =>
    Array.from({ length: definition.counts[type] }, () => type),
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

    const items: BakedLevel['items'] = [];
    for (const placement of definition.itemPlacements) {
      const near =
        placement.prefer === 'far' ? nearest + (farthest - nearest) * FAR_FRACTION : nearest;
      for (let tries = 0; tries < SITE_ATTEMPTS; tries++) {
        const angle = random() * Math.PI * 2;
        const distance = near + random() * (farthest - near);
        const x = round(Math.cos(angle) * distance);
        const z = round(Math.sin(angle) * distance);
        if (Math.hypot(x, z) < nearest || Math.hypot(x, z) > farthest) continue;
        const y = groundY(level, [], x, z);
        const candidate = { type: placement.type, x, z };
        const fits =
          fitsTerrain(placement.type, y, seaY) &&
          (placement.prefer !== 'high' || y > seaY + HIGH_ABOVE_SEA) &&
          [...minerals, ...items].every((site) => sitesAreApart(site, candidate));
        if (fits) {
          items.push({ x, z });
          break;
        }
      }
    }
    if (items.length === definition.itemPlacements.length) return { landingDir, minerals, items };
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
    `import type { SiteType } from '../types';

export interface BakedLevel {
  landingDir: [number, number, number];
  minerals: { type: SiteType; x: number; z: number }[];
  items: { x: number; z: number }[];
}

// Written by tools/bake-levels.ts. Do not edit by hand.
export const BAKED_SITES: Record<string, BakedLevel> = ${JSON.stringify(baked, null, 2)};
`,
  );
  console.log(`Baked ${Object.keys(baked).length} levels`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeBakedSites();
