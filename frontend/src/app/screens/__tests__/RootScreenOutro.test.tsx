import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../../features/support/render-with-i18n';
import {
  OUTRO_CONGRATULATIONS_MS,
  OUTRO_ENTRY_MS,
  OUTRO_EXIT_DURATION_MS,
  OUTRO_LINES,
  OUTRO_PAUSE_MS,
  OUTRO_REPLAY_APPROACH_MS,
} from '../../../content/cinematics';
import { createNewSave, type Save } from '../../../meta/save';
import type { AudioDirector } from '../../audio/audio-director';
import { createSaveStorage } from '../../persistence/save-storage';
import { createSaveStore } from '../../save-store';
import { RootScreen, type MissionComponent } from '../RootScreen';

const FakeMission: MissionComponent = ({ level }) => <p>mission on {level.name}</p>;

const seen = (save: Save): Save => ({ ...save, introSeen: true });
const finished = (save: Save): Save => ({
  ...seen(save),
  levels: { 12: { completions: 1, bestScore: 0, bestTime: 0, stars: 0 } },
});

function setup({
  change = seen,
  startCinematic,
}: { change?: (save: Save) => Save; startCinematic?: 'intro' | 'outro' } = {}) {
  const store = createSaveStore(
    createSaveStorage(null, change(createNewSave({ language: 'en', theme: 'dark' }))),
  );
  const audio = {
    setVolumes: vi.fn(),
    playTrack: vi.fn(),
    playCue: vi.fn(),
    uiBack: vi.fn(),
  } as unknown as AudioDirector;
  renderWithI18n(
    <RootScreen
      webgl2
      Mission={FakeMission}
      store={store}
      audio={audio}
      startCinematic={startCinematic}
    />,
  );
  return { audio };
}

const passTime = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('T-CINEMA: RootScreen and the ending (spec 8.1)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('pauses over the selector after the congratulations, and then interrupts', () => {
    const { audio } = setup({ startCinematic: 'outro' });
    expect(screen.getByRole('heading', { name: 'Congratulations!' })).toBeInTheDocument();
    click('Back to missions');
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    expect(screen.getAllByRole('article', { hidden: true })).toHaveLength(12);
    expect(audio.playCue).not.toHaveBeenCalled();
    passTime(OUTRO_PAUSE_MS);
    expect(screen.getByTestId('outro-line')).toHaveTextContent('Wait…');
    expect(audio.playCue).toHaveBeenCalledWith({ id: 'transmission', rate: 1 });
  });

  it('moves on from the congratulations by itself', () => {
    setup({ startCinematic: 'outro' });
    passTime(OUTRO_CONGRATULATIONS_MS - 1);
    expect(screen.getByRole('heading', { name: 'Congratulations!' })).toBeInTheDocument();
    passTime(1);
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
    passTime(OUTRO_PAUSE_MS);
    expect(screen.getByTestId('outro-line')).toHaveTextContent('Wait…');
  });

  it('plays every line and closes by itself', () => {
    setup({ startCinematic: 'outro' });
    click('Back to missions');
    passTime(OUTRO_PAUSE_MS);
    for (const { durationMs } of OUTRO_LINES) passTime(durationMs);
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'false');
    passTime(OUTRO_ENTRY_MS);
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
    passTime(OUTRO_EXIT_DURATION_MS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('skips to the selector', () => {
    setup({ startCinematic: 'outro' });
    click('Back to missions');
    click('Skip');
    passTime(OUTRO_EXIT_DURATION_MS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the hopeful music until the pause, then plays its own, and then the menu again', () => {
    const { audio } = setup({ startCinematic: 'outro' });
    expect(audio.playTrack).toHaveBeenLastCalledWith('menu');
    click('Back to missions');
    expect(audio.playTrack).toHaveBeenLastCalledWith('outro');
    click('Skip');
    passTime(OUTRO_EXIT_DURATION_MS);
    expect(audio.playTrack).toHaveBeenLastCalledWith('menu');
  });

  it('offers Replay ending only after the last level', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Replay ending' })).not.toBeInTheDocument();
  });

  it('replays with the approach and without the congratulations', () => {
    setup({ change: finished });
    click('Replay ending');
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    expect(screen.getByText(/it was not too late/)).toBeInTheDocument();
    passTime(OUTRO_REPLAY_APPROACH_MS);
    expect(screen.queryByText(/it was not too late/)).not.toBeInTheDocument();
    passTime(OUTRO_PAUSE_MS);
    expect(screen.getByTestId('outro-line')).toBeInTheDocument();
  });
});
