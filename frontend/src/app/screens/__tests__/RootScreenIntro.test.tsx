import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../../features/support/render-with-i18n';
import { INTRO_EXIT_DURATION_MS, INTRO_PARAGRAPH_DURATION_MS } from '../../../content/intro';
import { createNewSave, type Save } from '../../../meta/save';
import { createSaveStorage } from '../../persistence/save-storage';
import { createSaveStore } from '../../save-store';
import { CongratulationsScreen } from '../../../ui/CongratulationsScreen';
import { RootScreen, type MissionComponent } from '../RootScreen';

const FakeMission: MissionComponent = ({ level }) => <p>mission on {level.name}</p>;

function setup({
  autoIntro = true,
  startLevelId,
  change = (save: Save) => save,
}: { autoIntro?: boolean; startLevelId?: number; change?: (save: Save) => Save } = {}) {
  const store = createSaveStore(
    createSaveStorage(null, change(createNewSave({ language: 'en', theme: 'dark' }))),
  );
  renderWithI18n(
    <RootScreen
      webgl2
      Mission={FakeMission}
      store={store}
      autoIntro={autoIntro}
      startLevelId={startLevelId}
    />,
  );
  return { store, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}

const seen = (save: Save) => ({ ...save, introSeen: true });
const passTime = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('RootScreen: the intro (spec 8)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows over the selector on the first visit', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Begin' })).toBeInTheDocument();
    expect(screen.getAllByRole('article', { hidden: true })).toHaveLength(12);
  });

  it('does not show once seen', () => {
    setup({ change: seen });
    expect(screen.queryByRole('button', { name: 'Begin' })).not.toBeInTheDocument();
  });

  it('does not show unless the build asks for it', () => {
    setup({ autoIntro: false });
    expect(screen.queryByRole('button', { name: 'Begin' })).not.toBeInTheDocument();
  });

  it('does not interrupt a mission opened directly', () => {
    setup({ startLevelId: 1 });
    expect(screen.queryByRole('button', { name: 'Begin' })).not.toBeInTheDocument();
  });

  it('marks it as seen on Begin, and starts the music', async () => {
    const { store, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    expect(store.getSnapshot().introSeen).toBe(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
  });

  it('does not mark it as seen on Skip, and leaves after the exit', async () => {
    const { store, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
    passTime(INTRO_EXIT_DURATION_MS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.getSnapshot().introSeen).toBe(false);
  });

  it('runs the story to the end, and stops the music', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    for (const text of [
      'In a distant',
      'But such',
      'It was then',
      'Explorers',
      'On those',
      'Now',
    ]) {
      expect(screen.getByTestId('intro-paragraph')).toHaveTextContent(text);
      passTime(INTRO_PARAGRAPH_DURATION_MS);
    }
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
    passTime(INTRO_EXIT_DURATION_MS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });

  it('keeps the story running while the save changes', async () => {
    const { store, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    passTime(INTRO_PARAGRAPH_DURATION_MS - 1);
    act(() => store.update((save) => ({ ...save, stats: { explosions: 1 } })));
    passTime(1);
    expect(screen.getByTestId('intro-paragraph')).toHaveTextContent('But such');
  });

  it('replays from the selector, without changing the save', async () => {
    const { store, user } = setup({ change: seen });
    const before = store.getSnapshot();
    await user.click(screen.getByRole('button', { name: 'Replay intro' }));
    expect(screen.getByRole('button', { name: 'Begin' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    expect(store.getSnapshot()).toBe(before);
  });

  it('starts a replay from the start, after an earlier one ended', async () => {
    const { user } = setup({ change: seen });
    await user.click(screen.getByRole('button', { name: 'Replay intro' }));
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    passTime(INTRO_PARAGRAPH_DURATION_MS);
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    passTime(INTRO_EXIT_DURATION_MS);
    await user.click(screen.getByRole('button', { name: 'Replay intro' }));
    expect(screen.getByRole('button', { name: 'Begin' })).toBeInTheDocument();
  });

  it('has no replay during a mission', () => {
    setup({ startLevelId: 1, change: seen });
    expect(screen.getByText('mission on Verdania')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Replay intro' })).not.toBeInTheDocument();
  });
});

describe('T-UI: the closing beat', () => {
  it('shows the last line of the story, over what it is given to draw behind it', () => {
    renderWithI18n(
      <CongratulationsScreen onContinue={vi.fn()} backdrop={<div data-testid="backdrop" />} />,
    );
    const main = within(screen.getByRole('main'));
    expect(main.getByText(/the windows of the city light up again/)).toBeInTheDocument();
    expect(main.getByTestId('backdrop')).toBeInTheDocument();
  });
});
