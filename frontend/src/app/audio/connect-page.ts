import type { AudioDirector } from './audio-director';

declare global {
  interface Window {
    /** Development only: what the audio is doing, for the scenarios. */
    dbgAudio?: { snapshot: AudioDirector['snapshot'] };
  }
}

/** The first gesture opens the sound, losing focus suspends it, and every button clicks. */
export function connectAudioToPage(audio: AudioDirector, page: Window): void {
  const unlock = () => audio.unlock();
  // A touch only counts as a gesture when it lifts, so pointerup is here for phones.
  page.addEventListener('pointerdown', unlock, { capture: true });
  page.addEventListener('pointerup', unlock, { capture: true });
  page.addEventListener('keydown', unlock, { capture: true });

  page.addEventListener('blur', () => audio.setSuspended('focus', true));
  page.addEventListener('focus', () => audio.setSuspended('focus', false));

  page.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest?.('button');
    // The on-screen controls of the game are not menus.
    if (button && !button.hasAttribute('data-silent')) audio.uiClick();
  });
}
