// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { setPlayerName } from '../progress';
import { createNewSave } from '../save';

const fresh = () => createNewSave({ language: 'en', theme: 'dark' });

describe('T-PROG: player name', () => {
  it('is Explorer on a new save', () => {
    expect(fresh().settings.playerName).toBe('Explorer');
  });

  it('accepts 1 to 16 characters', () => {
    expect(setPlayerName(fresh(), 'A').settings.playerName).toBe('A');
    expect(setPlayerName(fresh(), 'A'.repeat(16)).settings.playerName).toBe('A'.repeat(16));
  });

  it('removes spaces around the name', () => {
    expect(setPlayerName(fresh(), '  Ana  ').settings.playerName).toBe('Ana');
  });

  it.each([[''], ['   '], ['A'.repeat(17)]])('changes nothing for "%s"', (name) => {
    const save = fresh();
    expect(setPlayerName(save, name)).toBe(save);
  });

  it('changes nothing for the same name', () => {
    const save = fresh();
    expect(setPlayerName(save, 'Explorer')).toBe(save);
  });
});
