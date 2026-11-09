import type { InputFrame } from '../core/mission/types';
import type { TouchAction } from '../ui/view-types';

export type { TouchAction };

export type KeyAction = 'pause' | 'help' | 'restart';

const ACTIONS: Record<string, KeyAction> = {
  Escape: 'pause',
  KeyC: 'help',
  KeyR: 'restart',
};

const GAME_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'KeyE',
  'KeyQ',
  'KeyF',
]);

/** The key that each on-screen control stands for, so that both drive the same frame. */
const TOUCH_KEYS: Record<TouchAction, string> = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  thrust: 'Space',
  boost: 'ShiftLeft',
  laser: 'KeyE',
  radar: 'KeyQ',
  fire: 'KeyF',
};

export const isTouchDevice = (device: Pick<Navigator, 'maxTouchPoints'>): boolean =>
  device.maxTouchPoints > 0;

function axis(negative: boolean, positive: boolean): -1 | 0 | 1 {
  if (positive === negative) return 0;
  return positive ? 1 : -1;
}

export function frameFromKeys(held: ReadonlySet<string>, pressed: ReadonlySet<string>): InputFrame {
  return {
    moveX: axis(
      held.has('KeyA') || held.has('ArrowLeft'),
      held.has('KeyD') || held.has('ArrowRight'),
    ),
    moveY: axis(held.has('KeyS') || held.has('ArrowDown'), held.has('KeyW') || held.has('ArrowUp')),
    thrust: held.has('Space'),
    thrustPressed: pressed.has('Space'),
    boost: held.has('ShiftLeft') || held.has('ShiftRight'),
    laser: held.has('KeyE'),
    radarPressed: pressed.has('KeyQ'),
    // Only when held, so that frames from before Region II stay as they were.
    ...(held.has('KeyF') && { fire: true }),
  };
}

export interface Keyboard {
  frame(): InputFrame;
  /** Called after a step uses the frame, so that a press counts only once. */
  consumePresses(): void;
  hold(action: TouchAction): void;
  release(action: TouchAction): void;
  dispose(): void;
}

interface KeyboardCallbacks {
  onAction(action: KeyAction): void;
  onFocusLost(): void;
  /** False while a menu is open, so that Space and the arrows work on its buttons. */
  isCapturing?(): boolean;
}

export function createKeyboard(target: Window, callbacks: KeyboardCallbacks): Keyboard {
  const held = new Set<string>();
  const pressed = new Set<string>();

  const onKeyDown = (event: KeyboardEvent) => {
    const action = ACTIONS[event.code];
    if (action) {
      if (!event.repeat) callbacks.onAction(action);
      return;
    }
    if (!GAME_KEYS.has(event.code)) return;
    if (callbacks.isCapturing && !callbacks.isCapturing()) return;
    event.preventDefault();
    held.add(event.code);
    if (!event.repeat) pressed.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    held.delete(event.code);
  };
  // A key released while the window has no focus would otherwise stay held.
  const onBlur = () => {
    held.clear();
    pressed.clear();
    callbacks.onFocusLost();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);

  return {
    frame: () => frameFromKeys(held, pressed),
    consumePresses: () => pressed.clear(),
    hold(action) {
      if (callbacks.isCapturing && !callbacks.isCapturing()) return;
      const code = TOUCH_KEYS[action];
      if (!held.has(code)) pressed.add(code);
      held.add(code);
    },
    release(action) {
      held.delete(TOUCH_KEYS[action]);
    },
    dispose: () => {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
