import { ENDING_LEVEL_ID, levelById, levelsOfRegion } from '../../content/levels';
import { MINERALS } from '../../content/minerals';
import { moduleById, MODULES, originOfModule } from '../../content/modules';
import type { LevelConfig, ModuleId, ToolId } from '../../content/types';
import { COMBAT, type GameConstants } from '../../core/constants';
import { applyLoadout, slotsFor } from '../../meta/loadout';
import type { Save } from '../../meta/save';
import type { LoadoutView, StorageView } from '../../ui/view-types';

/** Every relic drop of Region II, unknown until found (spec 18.6). */
function relicsView(save: Save): NonNullable<StorageView['relics']> {
  return levelsOfRegion(2).flatMap((level) =>
    (level.aliens ?? []).flatMap((alien) => {
      if (!alien.drop || !('relic' in alien.drop)) return [];
      const id = `${level.slug}.${alien.drop.relic}`;
      const found = save.frontier.relics.includes(id);
      return [{ id, relicId: alien.drop.relic, planet: found ? level.name : null, found }];
    }),
  );
}

export function storageView(save: Save): StorageView {
  return {
    minerals: MINERALS.map(({ kind, levelId }) => {
      const count = save.storage.minerals[kind] ?? 0;
      return { kind, planet: levelById(levelId).name, found: count > 0, count };
    }),
    modules: MODULES.map(({ id }) => {
      const found = save.storage.modules.includes(id);
      return {
        id,
        found,
        planet: found ? (originOfModule(id)?.name ?? null) : null,
        equipped: save.loadout.includes(id),
      };
    }),
    // The Relics tab opens with Region II (spec 18.6).
    ...((save.levels[ENDING_LEVEL_ID]?.completions ?? 0) > 0 && { relics: relicsView(save) }),
  };
}

/** Equipped modules that are still owned. A reset can leave others behind. */
export function ownedLoadout(save: Save, loadout: readonly ModuleId[]): ModuleId[] {
  return loadout.filter((id) => save.storage.modules.includes(id));
}

export function loadoutView(
  save: Save,
  level: LevelConfig,
  loadout: readonly ModuleId[],
): LoadoutView {
  const slots = slotsFor(level);
  // Region I uses only the first 3 of a loadout saved in Region II (spec 18.1).
  const equipped = ownedLoadout(save, loadout).slice(0, slots);
  const tools = new Set<ToolId>([...level.tools, ...save.tools]);
  const full = equipped.length >= slots;
  return {
    isEmpty: save.storage.modules.length === 0,
    used: equipped.length,
    slots,
    modules: save.storage.modules.map((id) => {
      const { needsTool } = moduleById(id);
      const isEquipped = equipped.includes(id);
      return {
        id,
        equipped: isEquipped,
        recommended: level.recommended.includes(id),
        noEffect: needsTool !== undefined && !tools.has(needsTool),
        canToggle: isEquipped || !full,
      };
    }),
  };
}

export function resourcesWithLoadout(
  level: LevelConfig,
  loadout: readonly ModuleId[],
  unlockedTools: readonly ToolId[],
  constants: GameConstants,
  ownedRelics: readonly string[] = [],
) {
  const params = applyLoadout(level, loadout, unlockedTools, constants, ownedRelics);
  // Power cells charge the laser in core (spec 18.6), so the briefing adds them the same way.
  const laser = params.laser + (params.powerCells ?? 0) * COMBAT.POWER_CELL_LASER;
  return {
    fuel: params.fuel,
    battery: params.tools.includes('turbines') ? params.battery : null,
    laser: params.tools.includes('laser') ? laser : null,
    hp: params.hp,
  };
}
