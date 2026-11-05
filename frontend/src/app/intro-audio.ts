import { INTRO_AUDIO_VOLUME } from '../content/intro';

export type AudioElement = Pick<HTMLAudioElement, 'volume' | 'muted' | 'loop' | 'play' | 'pause'>;

export interface IntroAudio {
  /** Call from the click on Begin: browsers block sound without one. */
  play(): void;
  setMuted(muted: boolean): void;
  fadeOut(ms: number): void;
  stop(): void;
}

const FADE_STEPS = 20;

/**
 * The music of the intro. It never fails: with a missing file or a blocked play, the story
 * simply runs in silence (spec 8).
 */
export function createIntroAudio(create: () => AudioElement): IntroAudio {
  let element: AudioElement | null = null;
  let muted = false;
  let fade: ReturnType<typeof setInterval> | undefined;

  return {
    play() {
      try {
        element = create();
        element.loop = true;
        element.volume = INTRO_AUDIO_VOLUME;
        element.muted = muted;
        void Promise.resolve(element.play()).catch(() => undefined);
      } catch {
        // No sound, then.
      }
    },
    setMuted(next) {
      muted = next;
      if (element) element.muted = next;
    },
    fadeOut(ms) {
      if (!element) return;
      const playing = element;
      const start = playing.volume;
      let step = 0;
      clearInterval(fade);
      fade = setInterval(() => {
        step++;
        playing.volume = Math.max(0, start * (1 - step / FADE_STEPS));
        if (step >= FADE_STEPS) clearInterval(fade);
      }, ms / FADE_STEPS);
    },
    stop() {
      clearInterval(fade);
      element?.pause();
      element = null;
    },
  };
}
