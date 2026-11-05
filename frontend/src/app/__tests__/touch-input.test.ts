import { describe, expect, it, vi } from 'vitest';
import { createKeyboard, isTouchDevice, type Keyboard, type TouchAction } from '../input';

function newKeyboard(capturing = true): Keyboard {
  return createKeyboard(new EventTarget() as unknown as Window, {
    onAction: vi.fn(),
    onFocusLost: vi.fn(),
    isCapturing: () => capturing,
  });
}

describe('T-INP: touch input', () => {
  it.each<[TouchAction, Record<string, unknown>]>([
    ['up', { moveY: 1 }],
    ['down', { moveY: -1 }],
    ['left', { moveX: -1 }],
    ['right', { moveX: 1 }],
    ['thrust', { thrust: true, thrustPressed: true }],
    ['boost', { boost: true }],
    ['laser', { laser: true }],
    ['radar', { radarPressed: true }],
  ])('%s gives the same frame as its key', (action, expected) => {
    const keyboard = newKeyboard();
    keyboard.hold(action);
    expect(keyboard.frame()).toMatchObject(expected);
  });

  it('stops when released', () => {
    const keyboard = newKeyboard();
    keyboard.hold('thrust');
    keyboard.consumePresses();
    expect(keyboard.frame()).toMatchObject({ thrust: true, thrustPressed: false });
    keyboard.release('thrust');
    expect(keyboard.frame().thrust).toBe(false);
  });

  it('holds several at once, as two thumbs do', () => {
    const keyboard = newKeyboard();
    keyboard.hold('left');
    keyboard.hold('thrust');
    expect(keyboard.frame()).toMatchObject({ moveX: -1, thrust: true });
  });

  it('ignores the controls while a menu is open', () => {
    const keyboard = newKeyboard(false);
    keyboard.hold('thrust');
    expect(keyboard.frame().thrust).toBe(false);
  });

  it('knows a touch device by its touch points', () => {
    expect(isTouchDevice({ maxTouchPoints: 5 })).toBe(true);
    expect(isTouchDevice({ maxTouchPoints: 0 })).toBe(false);
  });
});
