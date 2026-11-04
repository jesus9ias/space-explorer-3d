import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKeyboard, type Keyboard } from '../input';

describe('createKeyboard: while paused', () => {
  let keyboard: Keyboard | undefined;
  afterEach(() => keyboard?.dispose());

  const key = (code: string) => {
    const event = new KeyboardEvent('keydown', { code, cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  function setup(capturing: boolean) {
    const onAction = vi.fn();
    keyboard = createKeyboard(window, {
      onAction,
      onFocusLost: vi.fn(),
      isCapturing: () => capturing,
    });
    return { keyboard, onAction };
  }

  it('leaves Space to the focused button', () => {
    setup(false);
    expect(key('Space').defaultPrevented).toBe(false);
  });

  it('does not register game keys', () => {
    const { keyboard } = setup(false);
    key('KeyD');
    key('Space');
    expect(keyboard.frame()).toMatchObject({ moveX: 0, thrust: false, thrustPressed: false });
  });

  it('still handles the action keys', () => {
    const { onAction } = setup(false);
    key('Escape');
    expect(onAction).toHaveBeenCalledWith('pause');
  });

  it('captures game keys when it is live', () => {
    const { keyboard } = setup(true);
    expect(key('Space').defaultPrevented).toBe(true);
    expect(keyboard.frame().thrust).toBe(true);
  });
});
