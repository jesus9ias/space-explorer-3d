import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKeyboard, frameFromKeys, type Keyboard } from '../input';

const NONE = new Set<string>();

describe('frameFromKeys', () => {
  it.each([
    ['KeyD', { moveX: 1 }],
    ['ArrowRight', { moveX: 1 }],
    ['KeyA', { moveX: -1 }],
    ['ArrowLeft', { moveX: -1 }],
    ['KeyW', { moveY: 1 }],
    ['ArrowUp', { moveY: 1 }],
    ['KeyS', { moveY: -1 }],
    ['ArrowDown', { moveY: -1 }],
    ['Space', { thrust: true }],
    ['ShiftLeft', { boost: true }],
    ['ShiftRight', { boost: true }],
    ['KeyE', { laser: true }],
  ])('%s gives %o', (code, expected) => {
    expect(frameFromKeys(new Set([code]), NONE)).toMatchObject(expected);
  });

  it('cancels opposite keys', () => {
    expect(frameFromKeys(new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS']), NONE)).toMatchObject({
      moveX: 0,
      moveY: 0,
    });
  });

  it('reports fresh presses of Space and Q', () => {
    expect(frameFromKeys(new Set(['Space']), new Set(['Space']))).toMatchObject({
      thrust: true,
      thrustPressed: true,
    });
    expect(frameFromKeys(NONE, new Set(['KeyQ']))).toMatchObject({ radarPressed: true });
    expect(frameFromKeys(new Set(['KeyQ']), NONE)).toMatchObject({ radarPressed: false });
  });
});

describe('createKeyboard', () => {
  let keyboard: Keyboard | undefined;
  afterEach(() => keyboard?.dispose());

  const key = (type: 'keydown' | 'keyup', code: string, repeat = false) => {
    const event = new KeyboardEvent(type, { code, repeat, cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  function setup() {
    const onAction = vi.fn();
    const onFocusLost = vi.fn();
    keyboard = createKeyboard(window, { onAction, onFocusLost });
    return { keyboard, onAction, onFocusLost };
  }

  it('holds a key until it is released', () => {
    const { keyboard } = setup();
    key('keydown', 'KeyD');
    expect(keyboard.frame().moveX).toBe(1);
    keyboard.consumePresses();
    expect(keyboard.frame().moveX).toBe(1);
    key('keyup', 'KeyD');
    expect(keyboard.frame().moveX).toBe(0);
  });

  it('reports a fresh press until it is consumed', () => {
    const { keyboard } = setup();
    key('keydown', 'Space');
    expect(keyboard.frame().thrustPressed).toBe(true);
    expect(keyboard.frame().thrustPressed).toBe(true);
    keyboard.consumePresses();
    expect(keyboard.frame().thrustPressed).toBe(false);
    expect(keyboard.frame().thrust).toBe(true);
  });

  it('keeps a quick tap until a step consumes it', () => {
    const { keyboard } = setup();
    key('keydown', 'Space');
    key('keyup', 'Space');
    expect(keyboard.frame()).toMatchObject({ thrust: false, thrustPressed: true });
  });

  it('does not count key repeat as a new press', () => {
    const { keyboard } = setup();
    key('keydown', 'Space');
    keyboard.consumePresses();
    key('keydown', 'Space', true);
    expect(keyboard.frame().thrustPressed).toBe(false);
  });

  it('stops the page from scrolling with game keys', () => {
    setup();
    for (const code of ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      expect(key('keydown', code).defaultPrevented).toBe(true);
    }
  });

  it('leaves other keys alone', () => {
    setup();
    expect(key('keydown', 'Tab').defaultPrevented).toBe(false);
    expect(key('keydown', 'F5').defaultPrevented).toBe(false);
  });

  it('releases every key when the window loses focus', () => {
    const { keyboard, onFocusLost } = setup();
    key('keydown', 'KeyD');
    key('keydown', 'Space');
    window.dispatchEvent(new Event('blur'));
    expect(keyboard.frame()).toMatchObject({ moveX: 0, thrust: false, thrustPressed: false });
    expect(onFocusLost).toHaveBeenCalledOnce();
  });

  it.each([
    ['Escape', 'pause'],
    ['KeyC', 'help'],
    ['KeyR', 'restart'],
  ])('%s asks for %s, once per press', (code, action) => {
    const { onAction } = setup();
    key('keydown', code);
    key('keydown', code, true);
    expect(onAction).toHaveBeenCalledOnce();
    expect(onAction).toHaveBeenCalledWith(action);
  });

  it('stops listening after dispose', () => {
    const { keyboard, onAction } = setup();
    keyboard.dispose();
    key('keydown', 'Escape');
    expect(onAction).not.toHaveBeenCalled();
  });
});
