import { strict as assert } from 'node:assert';
import { Then } from '@cucumber/cucumber';
import { LEVELS } from '../../../src/content/levels';
import { levelSchema } from '../../../src/content/schema';
import en from '../../../src/i18n/en.json' with { type: 'json' };
import es from '../../../src/i18n/es.json' with { type: 'json' };
import { checkSites } from '../../../tools/check-sites';
import { TEST_CONSTANTS as C } from '../../support/test-constants';

type Lore = Record<string, { p1?: string; p2?: string; p3?: string }>;
const loreOf = (catalog: unknown) => (catalog as { planet: { info: Lore } }).planet.info;

Then('all 12 levels pass the level schema', function () {
  assert.equal(LEVELS.length, 12);
  for (const level of LEVELS) {
    const result = levelSchema.safeParse(level);
    assert.ok(result.success, `${level.name}: ${result.error?.message}`);
  }
});

Then('each has text in both languages', function () {
  for (const catalog of [en, es]) {
    for (const { slug } of LEVELS) {
      const entry = loreOf(catalog)[slug];
      assert.ok(entry?.p1 && entry.p2 && entry.p3, `Missing lore for ${slug}`);
    }
  }
});

Then('every mineral and item site in every level meets its rule from section 6.1', function () {
  for (const level of LEVELS) {
    assert.deepEqual(checkSites(level, [...level.minerals, ...level.items]), [], level.name);
  }
});

Then('all sites are at least {int} metres apart', function (metres: number) {
  for (const level of LEVELS) {
    const sites = [...level.minerals, ...level.items];
    sites.forEach((a, i) => {
      for (const b of sites.slice(i + 1)) {
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= metres, level.name);
      }
    });
  }
});

Then('each level with an underwater mineral provides turbines', function () {
  for (const level of LEVELS) {
    if (level.minerals.some((site) => site.type === 'underwater')) {
      assert.ok(level.tools.includes('turbines'), level.name);
    }
  }
});

Then('each level with a buried mineral provides the laser', function () {
  for (const level of LEVELS) {
    if (level.minerals.some((site) => site.type === 'buried')) {
      assert.ok(level.tools.includes('laser'), level.name);
    }
  }
});

Then('laser charge is at least twice the digging time of its buried minerals', function () {
  const digTime = (C.BURIED_DEPTH - C.EXPOSE_MARGIN) / C.DIG_RATE;
  for (const level of LEVELS) {
    const buried = level.minerals.filter((site) => site.type === 'buried').length;
    assert.ok(level.laser >= 2 * digTime * buried, level.name);
  }
});

Then(
  'no text in en.json or es.json mentions {string} or {string}',
  function (a: string, b: string) {
    for (const catalog of [en, es]) {
      const text = JSON.stringify(catalog);
      for (const word of [a, b]) {
        assert.equal(new RegExp(`\\b${word}\\b`, 'i').test(text), false, word);
      }
    }
  },
);
