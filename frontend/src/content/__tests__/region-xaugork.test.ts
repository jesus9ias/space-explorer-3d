// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { LEVELS, levelsOfRegion } from '../levels';
import { TRANSMISSION_LINE_MS, TRANSMISSIONS, transmissionFor } from '../transmissions';

/** The fighters of the Orbit column of the table in spec 18.9. */
const FIGHTERS: Record<number, number> = {
  13: 2,
  14: 2,
  15: 6,
  16: 3,
  17: 3,
  18: 7,
  19: 4,
  20: 4,
  21: 8,
  22: 5,
  23: 6,
  24: 9,
};

type Catalog = { [key: string]: string | Catalog };

function lookup(catalog: Catalog, key: string): string | undefined {
  let node: string | Catalog | undefined = catalog;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

describe('T-CONTENT: the Xaugork in orbit (spec 18.5, 18.9)', () => {
  it('gives each Region II level the fighters of its row', () => {
    for (const level of levelsOfRegion(2)) {
      expect(level.orbit.fighters, level.name).toBe(FIGHTERS[level.id]);
    }
  });

  it('sends no fighters in Region I', () => {
    for (const level of levelsOfRegion(1)) expect(level.orbit.fighters ?? 0, level.name).toBe(0);
  });
});

describe('T-CONTENT: the transmission of level 13 (spec 18.5)', () => {
  it('holds a line for 12 seconds', () => {
    expect(TRANSMISSION_LINE_MS).toBe(12_000);
  });

  it('is the only transmission, first the Empire and then Central Command', () => {
    expect(Object.keys(TRANSMISSIONS).map(Number)).toEqual([13]);
    expect(transmissionFor(13)?.map((line) => line.sender)).toEqual(['xaugork', 'command']);
    for (const level of LEVELS.filter((candidate) => candidate.id !== 13)) {
      expect(transmissionFor(level.id), level.name).toBeUndefined();
    }
  });

  it('has its lines in both languages', () => {
    for (const line of transmissionFor(13)!) {
      expect(lookup(en as Catalog, line.key), line.key).toBeTruthy();
      expect(lookup(es as Catalog, line.key), line.key).toBeTruthy();
    }
  });

  it('says the words of the spec', () => {
    const [threat, command] = transmissionFor(13)!;
    expect(lookup(en as Catalog, threat!.key)).toMatch(/^Human vessel\. This region belongs/);
    expect(lookup(es as Catalog, threat!.key)).toMatch(/^Nave humana\. Esta región pertenece/);
    expect(lookup(en as Catalog, command!.key)).toMatch(/^Explorer, this is Central Command\./);
    expect(lookup(es as Catalog, command!.key)).toMatch(/^Explorador, aquí Comando Central\./);
    expect(lookup(en as Catalog, 'transmission.sender.xaugork')).toBe(
      'Transmission · Xaugork Empire',
    );
    expect(lookup(es as Catalog, 'transmission.sender.xaugork')).toBe(
      'Transmisión · Imperio Xaugork',
    );
    expect(lookup(en as Catalog, 'transmission.sender.command')).toBe(
      'Transmission · Central Command',
    );
  });
});
