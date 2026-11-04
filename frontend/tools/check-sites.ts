import type { LevelConfig, SiteType } from '../src/content/types';
import { groundY, seaHeight } from '../src/core/terrain/terrain';

const MIN_APART = 35;
const SURFACE_ABOVE_SEA = 3;
const BURIED_ABOVE_SEA = 6;
const UNDERWATER_MIN_DEPTH = 3;
const UNDERWATER_MAX_DEPTH = 8;
const LANDING_ABOVE_SEA = 1;

export function fitsTerrain(type: SiteType, y: number, seaY: number): boolean {
  if (type === 'underwater') {
    return y < seaY - UNDERWATER_MIN_DEPTH && y > seaY - UNDERWATER_MAX_DEPTH;
  }
  return y > seaY + (type === 'buried' ? BURIED_ABOVE_SEA : SURFACE_ABOVE_SEA);
}

export function landingFits(y: number, seaY: number): boolean {
  return y > seaY + LANDING_ABOVE_SEA;
}

export function sitesAreApart(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  return Math.hypot(a.x - b.x, a.z - b.z) >= MIN_APART;
}

type SiteLevel = Pick<
  LevelConfig,
  'seed' | 'freq' | 'amp' | 'radius' | 'seaLevel' | 'landingDir' | 'siteRange' | 'slug'
> &
  LevelConfig;

/** The site rules of spec 6.1. An empty list means the level meets them. */
export function checkSites(
  level: SiteLevel,
  sites: readonly { type: SiteType; x: number; z: number }[],
): string[] {
  const issues: string[] = [];
  const seaY = seaHeight(level);
  const [nearest, farthest] = level.siteRange;

  if (!landingFits(groundY(level, [], 0, 0), seaY)) {
    issues.push(`${level.slug}: the landing point is too low`);
  }
  sites.forEach((site, i) => {
    const where = `${level.slug}: ${site.type} site at ${site.x}, ${site.z}`;
    const distance = Math.hypot(site.x, site.z);
    if (distance < nearest || distance > farthest) issues.push(`${where} is out of range`);
    if (!fitsTerrain(site.type, groundY(level, [], site.x, site.z), seaY)) {
      issues.push(`${where} is on the wrong terrain`);
    }
    for (const other of sites.slice(i + 1)) {
      if (!sitesAreApart(site, other)) issues.push(`${where} is not far enough apart`);
    }
  });
  return issues;
}
