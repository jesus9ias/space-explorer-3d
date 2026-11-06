import { MODULES, type ModuleFamily } from '../content/modules';
import type { ModuleId } from '../content/types';
import type { IconName } from './Icon';

/** The icons share their names with the families. */
const FAMILY_ICONS: Record<ModuleFamily, IconName> = {
  fuel: 'fuel',
  battery: 'battery',
  laser: 'laser',
  radar: 'radar',
  hull: 'hull',
  shield: 'shield',
  flight: 'flight',
};

export function moduleFamily(id: ModuleId): ModuleFamily | undefined {
  return MODULES.find((module) => module.id === id)?.family;
}

export function moduleIcon(id: ModuleId): IconName {
  const family = moduleFamily(id);
  return family ? FAMILY_ICONS[family] : 'chip';
}
