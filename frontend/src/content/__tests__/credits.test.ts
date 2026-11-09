// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { creditEntries, CREDITS_STACK, INTRO_MUSIC_CREDIT } from '../credits';

const ALL = { author: 'A. Author', site: 'https://site.test', repo: 'https://repo.test/game' };

describe('T-CINEMA: the credits of the ending', () => {
  it('lists the author, the site, the repository, the stack and the music, in the order of spec 8.1', () => {
    expect(creditEntries(ALL)).toEqual([
      { label: 'createdBy', value: 'A. Author' },
      { label: 'website', value: 'https://site.test' },
      { label: 'sourceCode', value: 'https://repo.test/game' },
      { label: 'madeWith', value: CREDITS_STACK.madeWith.join(' · ') },
      { label: 'testedWith', value: CREDITS_STACK.testedWith.join(' · ') },
      { label: 'hostedWith', value: CREDITS_STACK.hostedWith.join(' · ') },
      { label: 'introMusic', value: INTRO_MUSIC_CREDIT },
    ]);
  });

  it('names the stack of spec 8.1', () => {
    expect(CREDITS_STACK).toEqual({
      madeWith: ['TypeScript', 'React', 'Three.js', 'Vite', 'i18next', 'simplex-noise', 'Zod'],
      testedWith: ['Vitest', 'Testing Library', 'Playwright', 'Cucumber'],
      hostedWith: ['AWS CDK', 'S3', 'CloudFront'],
    });
    expect(INTRO_MUSIC_CREDIT).toBe('"Musical Atmo Sound", Alien_I_Trust / Dimension X (Pixabay)');
  });

  it('leaves out a line whose setting is missing', () => {
    const labels = creditEntries({ site: 'https://site.test' }).map((entry) => entry.label);
    expect(labels).toEqual(['website', 'madeWith', 'testedWith', 'hostedWith', 'introMusic']);
  });

  it('leaves out every line of the settings when there are none', () => {
    const labels = creditEntries({}).map((entry) => entry.label);
    expect(labels).toEqual(['madeWith', 'testedWith', 'hostedWith', 'introMusic']);
  });
});
