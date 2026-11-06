// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectHeldKeys } from '../held-keys';

function key(
  type: 'keydown' | 'keyup',
  code: string,
  target: Element,
  repeat = false,
): KeyboardEvent {
  const event = new KeyboardEvent(type, { code, repeat, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('held keys and menu controls', () => {
  let disconnect: () => void;
  let button: HTMLButtonElement;
  let input: HTMLInputElement;

  beforeEach(() => {
    button = document.createElement('button');
    input = document.createElement('input');
    document.body.replaceChildren(button, input);
    disconnect = connectHeldKeys(document);
  });
  afterEach(() => {
    disconnect();
    document.body.replaceChildren();
  });

  it.each(['Space', 'Enter', 'NumpadEnter'])('blocks a repeat of %s on a button', (code) => {
    expect(key('keydown', code, button, true).defaultPrevented).toBe(true);
  });

  it('blocks the release of a Space that went down elsewhere', () => {
    key('keydown', 'Space', document.body);
    expect(key('keyup', 'Space', button).defaultPrevented).toBe(true);
  });

  it('blocks the release of a Space that went down before it was listening', () => {
    expect(key('keyup', 'Space', button).defaultPrevented).toBe(true);
  });

  it('leaves a fresh press on a button alone', () => {
    expect(key('keydown', 'Space', button).defaultPrevented).toBe(false);
    expect(key('keyup', 'Space', button).defaultPrevented).toBe(false);
  });

  it('accepts a new press after a held key is released', () => {
    key('keydown', 'Space', document.body);
    key('keydown', 'Space', button, true);
    key('keyup', 'Space', button);
    expect(key('keydown', 'Space', button).defaultPrevented).toBe(false);
    expect(key('keyup', 'Space', button).defaultPrevented).toBe(false);
  });

  it('keeps a press held on the same button working when it is released', () => {
    key('keydown', 'Space', button);
    key('keydown', 'Space', button, true);
    expect(key('keyup', 'Space', button).defaultPrevented).toBe(false);
  });

  it('lets Space repeat while typing in a field', () => {
    expect(key('keydown', 'Space', input, true).defaultPrevented).toBe(false);
  });

  it('lets other keys repeat on a button', () => {
    expect(key('keydown', 'Tab', button, true).defaultPrevented).toBe(false);
  });

  it('stops listening when disconnected', () => {
    disconnect();
    expect(key('keydown', 'Space', button, true).defaultPrevented).toBe(false);
  });
});
