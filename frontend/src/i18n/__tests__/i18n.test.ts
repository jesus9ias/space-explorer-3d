// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { compareCatalogs } from '../../../features/support/i18n-check';
import en from '../en.json';
import es from '../es.json';

describe('T-I18N: translation files', () => {
  it('en.json and es.json have the same keys, no empty values and matching variables', () => {
    expect(compareCatalogs(en, es)).toEqual([]);
  });

  it('reports a key missing from either file', () => {
    expect(compareCatalogs({ a: 'x', b: 'y' }, { a: 'x', c: 'z' })).toEqual([
      'b: missing in second catalog',
      'c: missing in first catalog',
    ]);
  });

  it('compares nested keys', () => {
    expect(compareCatalogs({ a: { b: 'x' } }, { a: { c: 'x' } })).toEqual([
      'a.b: missing in second catalog',
      'a.c: missing in first catalog',
    ]);
  });

  it('reports empty values, including blank ones', () => {
    expect(compareCatalogs({ a: '' }, { a: '  ' })).toEqual([
      'a: empty in first catalog',
      'a: empty in second catalog',
    ]);
  });

  it('reports interpolation variables that do not match', () => {
    expect(compareCatalogs({ a: 'Hi {{name}}' }, { a: 'Hola {{nombre}}' })).toEqual([
      'a: variables differ',
    ]);
  });

  it('accepts the same variables in a different order', () => {
    expect(compareCatalogs({ a: '{{x}} of {{y}}' }, { a: '{{y}}: {{x}}' })).toEqual([]);
  });
});
