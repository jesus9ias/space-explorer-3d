// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createAudioDirector, type AudioDirector, type AudioEngine } from '../audio-director';
import { connectAudioToPage } from '../connect-page';

function fakeDirector() {
  const director = {
    unlock: vi.fn(),
    uiClick: vi.fn(),
    setSuspended: vi.fn(),
  };
  return director as unknown as AudioDirector & typeof director;
}

function fakeEngine(state: string) {
  return {
    load: vi.fn(async () => null),
    startMusic: vi.fn(),
    stopMusic: vi.fn(),
    playOnce: vi.fn(),
    startLoop: vi.fn(),
    setLoopGain: vi.fn(),
    stopLoop: vi.fn(),
    setBusVolume: vi.fn(),
    setLowPass: vi.fn(),
    suspend: vi.fn(),
    resume: vi.fn(),
    state: () => state,
    level: () => 0,
  } satisfies AudioEngine;
}

describe('T-AUD: audio and the page', () => {
  it.each(['pointerdown', 'pointerup', 'keydown'])('%s opens the sound', (type) => {
    const page = new EventTarget() as unknown as Window;
    const audio = fakeDirector();
    connectAudioToPage(audio, page);
    (page as unknown as EventTarget).dispatchEvent(new Event(type));
    expect(audio.unlock).toHaveBeenCalled();
  });

  it('clicks for a button, but not for an on-screen control of the game', () => {
    const add = (tag: string, id: string, parent: HTMLElement = document.body) => {
      const element = document.createElement(tag);
      element.id = id;
      parent.append(element);
      return element;
    };
    add('button', 'menu');
    const game = add('button', 'game');
    game.dataset.silent = 'true';
    add('span', 'inner', game);
    add('p', 'text');
    const audio = fakeDirector();
    connectAudioToPage(audio, window);
    const click = (id: string) =>
      document.getElementById(id)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    click('inner');
    click('game');
    click('text');
    expect(audio.uiClick).not.toHaveBeenCalled();
    click('menu');
    expect(audio.uiClick).toHaveBeenCalledTimes(1);
  });

  it('tries again on a later gesture if the browser kept the sound closed', () => {
    const engine = fakeEngine('suspended');
    const director = createAudioDirector(() => engine);
    director.unlock();
    director.unlock();
    expect(engine.resume).toHaveBeenCalled();
  });

  it('does not open the sound on a gesture while paused', () => {
    const engine = fakeEngine('suspended');
    const director = createAudioDirector(() => engine);
    director.unlock();
    engine.resume.mockClear();
    director.setSuspended('pause', true);
    director.unlock();
    expect(engine.resume).not.toHaveBeenCalled();
  });
});
