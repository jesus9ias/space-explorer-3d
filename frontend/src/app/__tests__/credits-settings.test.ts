// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CREDITS_VARIABLES, creditsSettings } from '../credits-settings';

describe('T-CINEMA: the build settings of the credits (spec 8.1, D-15)', () => {
  it('reads the author, the site and the repository from the build', () => {
    expect(
      creditsSettings({
        VITE_CREDITS_AUTHOR: 'A. Author',
        VITE_CREDITS_SITE_URL: 'https://site.test',
        VITE_CREDITS_REPO_URL: 'https://repo.test/game',
      }),
    ).toEqual({ author: 'A. Author', site: 'https://site.test', repo: 'https://repo.test/game' });
  });

  it('trims the values', () => {
    expect(creditsSettings({ VITE_CREDITS_AUTHOR: '  A. Author \n' })).toEqual({
      author: 'A. Author',
    });
  });

  it('leaves out what is missing, blank or not text', () => {
    expect(creditsSettings({})).toEqual({});
    expect(
      creditsSettings({
        VITE_CREDITS_AUTHOR: '',
        VITE_CREDITS_SITE_URL: '   ',
        VITE_CREDITS_REPO_URL: true,
      }),
    ).toEqual({});
  });

  it('ignores every other variable', () => {
    expect(creditsSettings({ VITE_OTHER: 'x', MODE: 'production' })).toEqual({});
  });

  it('documents each variable in .env.example, with no value in it', () => {
    const example = readFileSync(resolve(__dirname, '../../../.env.example'), 'utf8');
    expect(Object.values(CREDITS_VARIABLES)).toEqual([
      'VITE_CREDITS_AUTHOR',
      'VITE_CREDITS_SITE_URL',
      'VITE_CREDITS_REPO_URL',
    ]);
    for (const name of Object.values(CREDITS_VARIABLES)) {
      expect(example).toMatch(new RegExp(`^${name}=$`, 'm'));
    }
  });
});
