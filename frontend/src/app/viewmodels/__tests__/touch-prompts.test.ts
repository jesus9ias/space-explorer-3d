import { describe, expect, it } from 'vitest';
import en from '../../../i18n/en.json';
import es from '../../../i18n/es.json';
import type { HudView } from '../../../ui/view-types';
import { promptForTouch } from '../hud';

const KEY_NAMES = /\b(Space|Espacio|WASD|Shift|Q|E)\b/;

const withPrompt = (key: string) => ({ prompt: { key, params: {} } }) as unknown as HudView;

describe('T-INP: prompts on touch', () => {
  it('names the buttons for every prompt that names a key', () => {
    for (const [key, text] of Object.entries(en.prompt)) {
      if (key.startsWith('touch_') || !KEY_NAMES.test(text)) continue;
      const touchKey = promptForTouch(withPrompt(key)).prompt!.key;
      expect(touchKey, key).toBe(`touch_${key}`);
      expect(en.prompt[touchKey as keyof typeof en.prompt], key).not.toMatch(KEY_NAMES);
      expect(es.prompt[touchKey as keyof typeof es.prompt], key).not.toMatch(KEY_NAMES);
    }
  });

  it('leaves other prompts as they are', () => {
    expect(promptForTouch(withPrompt('mineralCollected')).prompt!.key).toBe('mineralCollected');
  });

  it('copes with no prompt', () => {
    const view = { prompt: null } as unknown as HudView;
    expect(promptForTouch(view)).toBe(view);
  });
});
