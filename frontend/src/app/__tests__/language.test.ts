import { describe, expect, it } from 'vitest';
import { defaultLanguage } from '../language';

describe('defaultLanguage', () => {
  it.each([
    ['es', 'es'],
    ['es-MX', 'es'],
    ['ES-es', 'es'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['fr-FR', 'en'],
    ['', 'en'],
    [undefined, 'en'],
  ])('%s gives %s', (browserLanguage, expected) => {
    expect(defaultLanguage(browserLanguage)).toBe(expected);
  });
});
