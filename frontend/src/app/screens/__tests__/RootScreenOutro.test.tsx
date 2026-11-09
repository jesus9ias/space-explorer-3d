import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../../features/support/render-with-i18n';
import {
  OUTRO_CONGRATULATIONS_MS,
  OUTRO_CREDITS_MS,
  OUTRO_ENTRY_MS,
  OUTRO_EXIT_DURATION_MS,
  OUTRO_LINES,
  OUTRO_MONTAGE,
  OUTRO_PAUSE_MS,
} from '../../../content/cinematics';
import type { CreditEntry } from '../../../content/credits';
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
  credits,
}: {
  change?: (save: Save) => Save;
  startCinematic?: 'intro' | 'outro';
  credits?: readonly CreditEntry[];
} = {}) {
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
      {...(credits && { credits })}
    />,
  );
  return { audio };
}

const passTime = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const skipButton = () => screen.queryByRole('button', { name: 'Skip' });
const passMontageFrom = (first: number) => {
  for (const { durationMs } of OUTRO_MONTAGE.slice(first)) passTime(durationMs);
};

describe('T-CINEMA: RootScreen and the ending (spec 8.1)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('goes from Back to missions straight to the credits, over the selector', () => {
    const { audio } = setup({ startCinematic: 'outro' });
    expect(screen.getByRole('heading', { name: 'Congratulations!' })).toBeInTheDocument();
    click('Back to missions');
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
    expect(screen.getByTestId('credits')).toBeInTheDocument();
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    expect(screen.getAllByRole('article', { hidden: true })).toHaveLength(12);
    expect(audio.playCue).not.toHaveBeenCalledWith({ id: 'transmission', rate: 1 });
  });

  it('pauses after the credits, and then interrupts', () => {
    const { audio } = setup({ startCinematic: 'outro' });
    click('Back to missions');
    passTime(OUTRO_CREDITS_MS);
    expect(screen.queryByTestId('credits')).not.toBeInTheDocument();
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    passTime(OUTRO_PAUSE_MS);
    expect(screen.getByTestId('outro-line')).toHaveTextContent('Wait…');
    expect(audio.playCue).toHaveBeenCalledWith({ id: 'transmission', rate: 1 });
  });

  it('goes on with the montage when the congratulations move on by themselves', () => {
    setup({ startCinematic: 'outro' });
    passTime(OUTRO_CONGRATULATIONS_MS - 1);
    expect(screen.getByRole('heading', { name: 'Congratulations!' })).toBeInTheDocument();
    passTime(1);
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByTestId('credits')).not.toBeInTheDocument();
    passTime(OUTRO_MONTAGE[1]!.durationMs);
    passTime(OUTRO_MONTAGE[2]!.durationMs);
    expect(screen.getByText(/the windows of the city light up again/)).toBeInTheDocument();
    passMontageFrom(3);
    expect(screen.getByTestId('credits')).toBeInTheDocument();
  });

  it('cannot be skipped the first time until the transmission begins', () => {
    setup({ startCinematic: 'outro' });
    passTime(OUTRO_CONGRATULATIONS_MS);
    expect(skipButton()).not.toBeInTheDocument();
    passMontageFrom(1);
    expect(skipButton()).not.toBeInTheDocument();
    passTime(OUTRO_CREDITS_MS);
    expect(skipButton()).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    passTime(OUTRO_PAUSE_MS);
    expect(screen.getByTestId('outro-line')).toHaveTextContent('Wait…');
    expect(skipButton()).toBeInTheDocument();
  });

  it('plays every line and closes by itself', () => {
    setup({ startCinematic: 'outro' });
    click('Back to missions');
    passTime(OUTRO_CREDITS_MS);
    passTime(OUTRO_PAUSE_MS);
    for (const { durationMs } of OUTRO_LINES) passTime(durationMs);
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'false');
    passTime(OUTRO_ENTRY_MS);
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
    passTime(OUTRO_EXIT_DURATION_MS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('skips to the selector once the transmission has begun', () => {
    setup({ startCinematic: 'outro' });
    click('Back to missions');
    passTime(OUTRO_CREDITS_MS);
    passTime(OUTRO_PAUSE_MS);
    click('Skip');
    passTime(OUTRO_EXIT_DURATION_MS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('plays the farewell to the end of the credits, then silence, then the new mission, then the menu', () => {
    const { audio } = setup({ startCinematic: 'outro' });
    expect(audio.playTrack).toHaveBeenLastCalledWith('farewell');
    click('Back to missions');
    expect(audio.playTrack).toHaveBeenLastCalledWith('farewell');
    passTime(OUTRO_CREDITS_MS);
    expect(audio.playTrack).toHaveBeenLastCalledWith(null);
    passTime(OUTRO_PAUSE_MS);
    expect(audio.playTrack).toHaveBeenLastCalledWith(null);
    passTime(OUTRO_LINES[0]!.durationMs);
    expect(audio.playTrack).toHaveBeenLastCalledWith('outro');
    click('Skip');
    passTime(OUTRO_EXIT_DURATION_MS);
    expect(audio.playTrack).toHaveBeenLastCalledWith('menu');
  });

  it('rolls the credits from its settings', () => {
    setup({
      startCinematic: 'outro',
      credits: [{ label: 'createdBy', value: 'A. Author' }],
    });
    click('Back to missions');
    const roll = within(screen.getByTestId('credits'));
    expect(roll.getByText('Created by')).toBeInTheDocument();
    expect(roll.getByText('A. Author')).toBeInTheDocument();
  });

  it('offers Replay ending only after the last level', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Replay ending' })).not.toBeInTheDocument();
  });

  it('replays the whole ending, without the title, and lets it be skipped from the start', () => {
    const { audio } = setup({ change: finished });
    click('Replay ending');
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
    expect(screen.getByText(/it was not too late/)).toBeInTheDocument();
    expect(skipButton()).toBeInTheDocument();
    expect(audio.playTrack).toHaveBeenLastCalledWith('farewell');
    passMontageFrom(0);
    expect(screen.queryByText(/it was not too late/)).not.toBeInTheDocument();
    expect(screen.getByTestId('credits')).toBeInTheDocument();
    passTime(OUTRO_CREDITS_MS);
    passTime(OUTRO_PAUSE_MS);
    expect(screen.getByTestId('outro-line')).toBeInTheDocument();
  });
});
