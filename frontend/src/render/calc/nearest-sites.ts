/** The sites closest to a point, nearest first. */
export function nearestSites<T extends { x: number; z: number }>(
  sites: readonly T[],
  x: number,
  z: number,
  count: number,
): T[] {
  const distance = (site: T) => Math.hypot(site.x - x, site.z - z);
  return [...sites].sort((a, b) => distance(a) - distance(b)).slice(0, count);
}
