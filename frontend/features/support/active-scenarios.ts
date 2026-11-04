export type ScenarioManifest = Record<string, string[]>;
export type ScenarioRunner = 'sim' | 'ui';

export function activeIds(manifest: ScenarioManifest): string[] {
  return Object.values(manifest).flat();
}

export function buildTagExpression(runner: ScenarioRunner, manifest: ScenarioManifest): string {
  const ids = activeIds(manifest);
  if (ids.length === 0) return `@${runner} and @no-active-scenarios`;
  return `@${runner} and (${ids.map((id) => `@${id}`).join(' or ')})`;
}

export function findMissingIds(manifest: ScenarioManifest, featureTexts: string[]): string[] {
  const allText = featureTexts.join('\n');
  return activeIds(manifest).filter((id) => !new RegExp(`@${id}\\b`).test(allText));
}
