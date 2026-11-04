import type { MineralKind } from './types';

export type MineralShape =
  | 'hex-prisms'
  | 'rough-cubes'
  | 'octahedron'
  | 'discs'
  | 'spikes'
  | 'pearls'
  | 'geode'
  | 'thorns'
  | 'prism-fan'
  | 'shards'
  | 'rings'
  | 'icosahedron';

export interface MineralDefinition {
  kind: MineralKind;
  levelId: number;
  shape: MineralShape;
  color: string;
}

/** Spec 7.10. Names and lore come from i18n: mineral.<kind>.name and .lore */
export const MINERALS: MineralDefinition[] = [
  { kind: 'verdanite', levelId: 1, shape: 'hex-prisms', color: '#4DE07A' },
  { kind: 'ferrumite', levelId: 2, shape: 'rough-cubes', color: '#D9682B' },
  { kind: 'cryolite', levelId: 3, shape: 'octahedron', color: '#9BE4FF' },
  { kind: 'aridite', levelId: 4, shape: 'discs', color: '#E8C468' },
  { kind: 'pyrolite', levelId: 5, shape: 'spikes', color: '#FF3B2F' },
  { kind: 'marisite', levelId: 6, shape: 'pearls', color: '#2FD6C3' },
  { kind: 'cavusite', levelId: 7, shape: 'geode', color: '#9A8FB5' },
  { kind: 'toxinite', levelId: 8, shape: 'thorns', color: '#C6F135' },
  { kind: 'prismatite', levelId: 9, shape: 'prism-fan', color: '#F04FD0' },
  { kind: 'stormite', levelId: 10, shape: 'shards', color: '#3F7BFF' },
  { kind: 'ferroxite', levelId: 11, shape: 'rings', color: '#D9B23A' },
  { kind: 'terminite', levelId: 12, shape: 'icosahedron', color: '#F3F0FF' },
];

export function mineralByKind(kind: MineralKind): MineralDefinition {
  const mineral = MINERALS.find((candidate) => candidate.kind === kind);
  if (!mineral) throw new Error(`Unknown mineral ${kind}`);
  return mineral;
}
