// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LEVEL_DEFINITIONS } from '../../src/content/levels/definitions';
import { bakeLevel } from '../bake-levels';
import { checkSites } from '../check-sites';

describe('bake-levels', () => {
  const definition = LEVEL_DEFINITIONS.find((level) => level.slug === 'glacius')!;

  it('gives the same sites every time', () => {
    expect(bakeLevel(definition)).toEqual(bakeLevel(definition));
  });

  it('places the numbers of minerals the definition asks for', () => {
    const { minerals } = bakeLevel(definition);
    const count = (type: string) => minerals.filter((site) => site.type === type).length;
    expect(count('surface')).toBe(3);
    expect(count('underwater')).toBe(1);
    expect(count('buried')).toBe(1);
  });

  it('meets the site rules', () => {
    const baked = bakeLevel(definition);
    expect(
      checkSites(
        { ...definition, landingDir: baked.landingDir, minerals: [], items: [] },
        baked.minerals,
      ),
    ).toEqual([]);
  });

  it('gives up with a clear message when a level cannot be placed', () => {
    const impossible = {
      ...definition,
      slug: 'impossible',
      seaLevel: 50,
      counts: { surface: 1, underwater: 0, buried: 0 },
    };
    expect(() => bakeLevel(impossible)).toThrow(/impossible/);
  });
});

describe('checkSites', () => {
  const definition = LEVEL_DEFINITIONS.find((level) => level.slug === 'glacius')!;
  const baked = bakeLevel(definition);
  const level = { ...definition, landingDir: baked.landingDir, minerals: [], items: [] };

  it('reports a site too close to the landing point', () => {
    const issues = checkSites(level, [{ type: 'surface', x: 1, z: 1 }]);
    expect(issues.join()).toMatch(/range/);
  });

  it('reports two sites too close to each other', () => {
    const [site] = baked.minerals;
    const issues = checkSites(level, [site!, { ...site!, x: site!.x + 1 }]);
    expect(issues.join()).toMatch(/apart/);
  });

  it('reports a site on the wrong terrain', () => {
    const underwater = baked.minerals.find((site) => site.type === 'underwater')!;
    const issues = checkSites(level, [{ ...underwater, type: 'buried' }]);
    expect(issues.join()).toMatch(/terrain/);
  });
});
