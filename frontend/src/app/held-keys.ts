const ACTIVATION_KEYS = new Set(['Space', 'Enter', 'NumpadEnter']);
const CONTROL = 'button, a[href], input[type="checkbox"], input[type="radio"]';

const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element && target.matches(CONTROL);

/**
 * A control takes Space or Enter only from a fresh press that started on it (spec 10.3). A menu
 * can open with its button focused while a key is still down from the mission: the browser would
 * activate that button on the key's repeat or release. Applies to every control, so ui needs no
 * part in it. Only the browser's default action is stopped: the game still hears the release.
 */
export function connectHeldKeys(doc: Document): () => void {
  const pressedOn = new Map<string, EventTarget | null>();

  const onKeyDown = (event: KeyboardEvent) => {
    if (!ACTIVATION_KEYS.has(event.code)) return;
    if (!event.repeat) pressedOn.set(event.code, event.target);
    else if (isControl(event.target)) event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (!ACTIVATION_KEYS.has(event.code)) return;
    if (isControl(event.target) && pressedOn.get(event.code) !== event.target) {
      event.preventDefault();
    }
    pressedOn.delete(event.code);
  };

  doc.addEventListener('keydown', onKeyDown, { capture: true });
  doc.addEventListener('keyup', onKeyUp, { capture: true });

  return () => {
    doc.removeEventListener('keydown', onKeyDown, { capture: true });
    doc.removeEventListener('keyup', onKeyUp, { capture: true });
  };
}
