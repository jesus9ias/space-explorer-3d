import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inAir, inLake, newMission, withState } from '../../../../features/support/mission-builder';
import { createMissionAudio, type MissionAudioOutput } from '../mission-audio';

function fakeOutput() {
  return {
    playTrack: vi.fn(),
    playSting: vi.fn(),
    playCue: vi.fn(),
    setLoops: vi.fn(),
    setLowPass: vi.fn(),
    setSuspended: vi.fn(),
  } satisfies MissionAudioOutput;
}

describe('T-AUD: mission audio', () => {
  let output: ReturnType<typeof fakeOutput>;
  beforeEach(() => {
    output = fakeOutput();
  });

  it("starts the level's track", () => {
    createMissionAudio(output, 'ice').start();
    expect(output.playTrack).toHaveBeenCalledWith('ice');
  });

  it('passes on cues, loops and the filter of each step', () => {
    const audio = createMissionAudio(output, 'ice');
    audio.update(inLake(newMission(), 5), [{ type: 'Submerged' }]);
    expect(output.playCue).toHaveBeenCalledWith(expect.objectContaining({ id: 'splash' }));
    expect(output.setLoops).toHaveBeenCalledWith(expect.objectContaining({ underwater: 1 }));
    expect(output.setLowPass).toHaveBeenCalledWith(true);
  });

  it('plays the sting when the mission ends', () => {
    const audio = createMissionAudio(output, 'ice');
    audio.update(withState(newMission(), { phase: 'COMPLETE' }), [{ type: 'MissionCompleted' }]);
    expect(output.playSting).toHaveBeenCalledWith('complete');
  });

  it('starts the track again after a restart, when the clock goes back', () => {
    const audio = createMissionAudio(output, 'ice');
    const late = withState(inAir(newMission()), { time: 30 });
    audio.start();
    audio.update(late, []);
    output.playTrack.mockClear();
    audio.update(withState(late, { time: 0 }), []);
    expect(output.playTrack).toHaveBeenCalledWith('ice');
  });

  it('warns again straight away after a restart', () => {
    const mission = newMission();
    const low = withState(inAir(mission), { fuel: mission.params.fuel * 0.05, time: 30 });
    const audio = createMissionAudio(output, 'ice');
    audio.update(low, []);
    output.playCue.mockClear();
    audio.update(withState(low, { time: 0 }), []);
    expect(output.playCue).toHaveBeenCalledWith(expect.objectContaining({ id: 'warning' }));
  });

  it('suspends while paused', () => {
    const audio = createMissionAudio(output, 'ice');
    audio.setPaused(true);
    expect(output.setSuspended).toHaveBeenLastCalledWith('pause', true);
    audio.setPaused(false);
    expect(output.setSuspended).toHaveBeenLastCalledWith('pause', false);
  });

  it('leaves nothing running when it stops', () => {
    const audio = createMissionAudio(output, 'ice');
    audio.setPaused(true);
    audio.stop();
    expect(output.setLoops).toHaveBeenLastCalledWith({});
    expect(output.setLowPass).toHaveBeenLastCalledWith(false);
    expect(output.setSuspended).toHaveBeenLastCalledWith('pause', false);
  });
});
