import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cueUrl, loopUrl, stingUrl, trackUrl } from '../../../content/audio';
import { createAudioDirector, type AudioEngine, type AudioSound } from '../audio-director';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeEngine() {
  const engine = {
    load: vi.fn(async (url: string): Promise<AudioSound | null> => url),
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
    state: () => 'running',
    level: () => 0,
  } satisfies AudioEngine;
  return engine;
}

describe('T-AUD: audio director', () => {
  let engine: ReturnType<typeof fakeEngine>;
  const newDirector = () => createAudioDirector(() => engine);

  beforeEach(() => {
    engine = fakeEngine();
  });

  it('builds nothing before the first gesture, then plays what was asked for', async () => {
    const create = vi.fn(() => engine);
    const director = createAudioDirector(create);
    director.playTrack('menu');
    expect(create).not.toHaveBeenCalled();
    expect(director.snapshot().track).toBe('menu');

    director.unlock();
    director.unlock();
    await flush();
    expect(create).toHaveBeenCalledTimes(1);
    expect(engine.startMusic).toHaveBeenCalledWith(trackUrl('menu'), expect.any(Number));
  });

  it('does not restart the track that is already playing', async () => {
    const director = newDirector();
    director.unlock();
    director.playTrack('ice');
    await flush();
    director.playTrack('ice');
    await flush();
    expect(engine.startMusic).toHaveBeenCalledTimes(1);
  });

  it('only starts the last track asked for, however the loads finish', async () => {
    const director = newDirector();
    director.unlock();
    director.playTrack('ice');
    director.playTrack('heat');
    await flush();
    expect(engine.startMusic).toHaveBeenCalledTimes(1);
    expect(engine.startMusic).toHaveBeenCalledWith(trackUrl('heat'), expect.any(Number));
  });

  it('fades the music out when no track is wanted', async () => {
    const director = newDirector();
    director.unlock();
    director.playTrack('ice');
    await flush();
    director.playTrack(null);
    expect(engine.stopMusic).toHaveBeenCalled();
    expect(director.snapshot().track).toBeNull();
  });

  it('replaces the track with a sting, and can play the track again afterwards', async () => {
    const director = newDirector();
    director.unlock();
    director.playTrack('ice');
    await flush();
    director.playSting('complete');
    await flush();
    expect(engine.stopMusic).toHaveBeenCalled();
    expect(engine.playOnce).toHaveBeenCalledWith(stingUrl('complete'), 'music', 1);
    expect(director.snapshot().track).toBeNull();

    director.playTrack('ice');
    await flush();
    expect(engine.startMusic).toHaveBeenCalledTimes(2);
  });

  it('starts, changes and stops loops as they come and go', async () => {
    const director = newDirector();
    director.unlock();
    await flush();
    director.setLoops({ thrusters: 1, wind: 0.5 });
    await flush();
    expect(engine.startLoop).toHaveBeenCalledWith(
      'thrusters',
      loopUrl('thrusters'),
      1,
      expect.any(Number),
    );
    expect(director.snapshot().loops.sort()).toEqual(['thrusters', 'wind']);

    director.setLoops({ wind: 0.9 });
    expect(engine.stopLoop).toHaveBeenCalledWith('thrusters', expect.any(Number));
    expect(engine.setLoopGain).toHaveBeenCalledWith('wind', 0.9, expect.any(Number));
    expect(director.snapshot().loops).toEqual(['wind']);
  });

  it('does not start a loop whose state ended while it was loading', async () => {
    const director = newDirector();
    director.unlock();
    director.setLoops({ laser: 1 });
    director.setLoops({});
    await flush();
    expect(engine.startLoop).not.toHaveBeenCalled();
  });

  it('is not touching the engine every step for a loop that did not change', async () => {
    const director = newDirector();
    director.unlock();
    director.setLoops({ wind: 0.5 });
    await flush();
    engine.setLoopGain.mockClear();
    director.setLoops({ wind: 0.5 });
    expect(engine.setLoopGain).not.toHaveBeenCalled();
  });

  it('plays cues, and counts them', async () => {
    const director = newDirector();
    director.unlock();
    director.playCue({ id: 'collect', rate: 1.2 });
    await flush();
    expect(engine.playOnce).toHaveBeenCalledWith(cueUrl('collect'), 'sfx', 1.2);
    expect(director.snapshot().cuesPlayed).toBe(1);
  });

  it('ignores cues before the first gesture and while suspended', async () => {
    const director = newDirector();
    director.playCue({ id: 'collect', rate: 1 });
    director.unlock();
    director.setSuspended('pause', true);
    director.playCue({ id: 'collect', rate: 1 });
    await flush();
    expect(engine.playOnce).not.toHaveBeenCalled();
  });

  it('stays suspended until every reason has gone', () => {
    const director = newDirector();
    director.unlock();
    director.setSuspended('pause', true);
    director.setSuspended('focus', true);
    expect(engine.suspend).toHaveBeenCalledTimes(1);
    director.setSuspended('focus', false);
    expect(engine.resume).not.toHaveBeenCalled();
    expect(director.snapshot().suspended).toBe(true);
    director.setSuspended('pause', false);
    expect(engine.resume).toHaveBeenCalledTimes(1);
    expect(director.snapshot().suspended).toBe(false);
  });

  it('applies the volumes, also those set before the first gesture', () => {
    const director = newDirector();
    director.setVolumes(0, 0.8);
    director.unlock();
    expect(engine.setBusVolume).toHaveBeenCalledWith('music', 0);
    expect(engine.setBusVolume).toHaveBeenCalledWith('sfx', 0.8);
    director.setVolumes(0.3, 0.8);
    expect(engine.setBusVolume).toHaveBeenCalledWith('music', 0.3);
    expect(director.snapshot()).toMatchObject({ musicVolume: 0.3, sfxVolume: 0.8 });
  });

  it('applies the low-pass filter only when it changes', () => {
    const director = newDirector();
    director.unlock();
    director.setLowPass(true);
    director.setLowPass(true);
    director.setLowPass(false);
    expect(engine.setLowPass.mock.calls).toEqual([[true], [false]]);
  });

  it('plays the back sound instead of the click for the same press', async () => {
    const director = newDirector();
    director.unlock();
    director.uiBack();
    director.uiClick();
    await flush();
    expect(engine.playOnce.mock.calls.map(([url]) => url)).toEqual([cueUrl('ui_back')]);
    director.uiClick();
    await flush();
    expect(engine.playOnce).toHaveBeenLastCalledWith(cueUrl('ui_click'), 'sfx', 1);
  });

  it('keeps working with files that do not load', async () => {
    engine.load.mockResolvedValue(null);
    const director = newDirector();
    director.unlock();
    director.playTrack('ice');
    director.setLoops({ wind: 1 });
    director.playCue({ id: 'collect', rate: 1 });
    await flush();
    expect(engine.startMusic).not.toHaveBeenCalled();
    expect(engine.startLoop).not.toHaveBeenCalled();
    expect(engine.playOnce).not.toHaveBeenCalled();
  });

  it('keeps working in a browser with no Web Audio', () => {
    const director = createAudioDirector(() => {
      throw new Error('No AudioContext');
    });
    expect(() => {
      director.unlock();
      director.playTrack('ice');
      director.setLoops({ wind: 1 });
      director.playCue({ id: 'collect', rate: 1 });
      director.setSuspended('pause', true);
    }).not.toThrow();
  });
});
