// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LEVEL_DEFINITIONS } from '../../src/content/levels/definitions';
import { bakeLevel } from '../bake-levels';

describe('bake-levels: items of Region II (spec 18.7)', () => {
  const withItems = LEVEL_DEFINITIONS.filter(
    (definition) => definition.xaugork && definition.itemPlacements.length > 0,
  );

  it('has Region II levels with items to check', () => {
    expect(withItems.length).toBe(8);
  });

  it.each(withItems.map((definition) => [definition.slug, definition] as const))(
    'moves no mineral and no alien of %s by placing its items',
    (_slug, definition) => {
      const baked = bakeLevel(definition);
      const bare = bakeLevel({ ...definition, itemPlacements: [] });
      expect(baked.landingDir).toEqual(bare.landingDir);
      expect(baked.minerals).toEqual(bare.minerals);
      expect(baked.aliens).toEqual(bare.aliens);
      expect(baked.items).toHaveLength(definition.itemPlacements.length);
    },
  );
});
