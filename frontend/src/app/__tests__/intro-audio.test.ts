// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTRO_AUDIO_VOLUME } from '../../content/intro';
import { createIntroAudio, type AudioElement } from '../intro-audio';

function fakeElement(play: () => Promise<void> = () => Promise.resolve()): AudioElement {
  return { volume: 1, muted: false, loop: false, play: vi.fn(play), pause: vi.fn() };
}

describe('intro audio', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates nothing until it plays', () => {
    const create = vi.fn(() => fakeElement());
    createIntroAudio(create);
    expect(create).not.toHaveBeenCalled();
  });

  it('plays in a loop at the volume of the intro', () => {
    const element = fakeElement();
    createIntroAudio(() => element).play();
    expect(element.play).toHaveBeenCalledOnce();
    expect(element.volume).toBe(INTRO_AUDIO_VOLUME);
    expect(element.loop).toBe(true);
  });

  it('ignores a rejected play', async () => {
    const element = fakeElement(() => Promise.reject(new Error('blocked')));
    expect(() => createIntroAudio(() => element).play()).not.toThrow();
    await vi.advanceTimersByTimeAsync(0);
  });

  it('ignores a play that throws', () => {
    const element = fakeElement(() => {
      throw new Error('no audio here');
    });
    expect(() => createIntroAudio(() => element).play()).not.toThrow();
  });

  it('ignores an element that cannot be created', () => {
    const audio = createIntroAudio(() => {
      throw new Error('no audio here');
    });
    expect(() => {
      audio.play();
      audio.setMuted(true);
      audio.fadeOut(1000);
      audio.stop();
    }).not.toThrow();
  });

  it('mutes, also before playing', () => {
    const element = fakeElement();
    const audio = createIntroAudio(() => element);
    audio.setMuted(true);
    audio.play();
    expect(element.muted).toBe(true);
    audio.setMuted(false);
    expect(element.muted).toBe(false);
  });

  it('fades out to silence over the given time', () => {
    const element = fakeElement();
    const audio = createIntroAudio(() => element);
    audio.play();
    audio.fadeOut(1000);
    vi.advanceTimersByTime(500);
    expect(element.volume).toBeGreaterThan(0);
    expect(element.volume).toBeLessThan(INTRO_AUDIO_VOLUME);
    vi.advanceTimersByTime(500);
    expect(element.volume).toBe(0);
  });

  it('stops playing, and stops any fade', () => {
    const element = fakeElement();
    const audio = createIntroAudio(() => element);
    audio.play();
    audio.fadeOut(1000);
    audio.stop();
    const volume = element.volume;
    expect(element.pause).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(element.volume).toBe(volume);
  });
});
