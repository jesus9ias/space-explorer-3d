import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../../features/support/render-with-i18n';
import { createNewSave } from '../../../meta/save';
import { createSaveStorage } from '../../persistence/save-storage';
import { createSaveStore } from '../../save-store';
import { RootScreen, type MissionComponent } from '../RootScreen';

const FakeMission: MissionComponent = ({ level, onEnded, onExit, onNextPlanet, onReplay }) => (
  <div>
    <p>mission on {level.name}</p>
    <button type="button" onClick={() => onEnded('COMPLETE')}>
      complete mission
    </button>
    <button type="button" onClick={onExit}>
      leave mission
    </button>
    <button type="button" onClick={onReplay}>
      replay mission
    </button>
    {onNextPlanet && (
      <button type="button" onClick={onNextPlanet}>
        go to next planet
      </button>
    )}
  </div>
);

function setup(change = (save: ReturnType<typeof createNewSave>) => save) {
  const defaults = change(createNewSave({ language: 'en', theme: 'dark' }));
  const store = createSaveStore(createSaveStorage(null, defaults));
  renderWithI18n(<RootScreen webgl2 Mission={FakeMission} store={store} />);
  return { store, user: userEvent.setup() };
}

const completedUpTo = (lastId: number) => (save: ReturnType<typeof createNewSave>) => ({
  ...save,
  levels: Object.fromEntries(
    Array.from({ length: lastId }, (_, i) => [
      i + 1,
      { completions: 1, bestScore: 0, bestTime: 0, stars: 0 },
    ]),
  ),
});

async function launch(user: ReturnType<typeof userEvent.setup>, name: string) {
  const card = within(screen.getByRole('article', { name }));
  await user.click(card.getByRole('button', { name: 'Play' }));
  await user.click(screen.getByRole('button', { name: 'Launch' }));
}

describe('RootScreen: flow (spec 4.1)', () => {
  it('starts in the level selector', () => {
    setup();
    expect(screen.getAllByRole('article')).toHaveLength(12);
  });

  it('goes from the selector through the briefing to the mission, and back', async () => {
    const { user } = setup();
    await launch(user, 'Verdania');
    expect(screen.getByText('mission on Verdania')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'leave mission' }));
    expect(screen.getAllByRole('article')).toHaveLength(12);
  });

  it('goes back from the briefing', async () => {
    const { user } = setup();
    const card = within(screen.getByRole('article', { name: 'Verdania' }));
    await user.click(card.getByRole('button', { name: 'Play' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getAllByRole('article')).toHaveLength(12);
  });

  it('opens the dossier over the selector', async () => {
    const { user } = setup();
    const card = within(screen.getByRole('article', { name: 'Caldera' }));
    await user.click(card.getByRole('button', { name: 'Info' }));
    expect(screen.getByRole('dialog', { name: 'Caldera' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('commits a completed mission once, unlocking the next level', async () => {
    const { user, store } = setup();
    await launch(user, 'Verdania');
    await user.click(screen.getByRole('button', { name: 'complete mission' }));
    expect(store.getSnapshot().levels[1]?.completions).toBe(1);
    await user.click(screen.getByRole('button', { name: 'leave mission' }));
    const ferrum = within(screen.getByRole('article', { name: 'Ferrum' }));
    expect(ferrum.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('continues to the briefing of the next planet', async () => {
    const { user } = setup();
    await launch(user, 'Verdania');
    await user.click(screen.getByRole('button', { name: 'go to next planet' }));
    expect(screen.getByRole('heading', { name: 'Ferrum' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Launch' })).toBeInTheDocument();
  });

  it('replays through the briefing', async () => {
    const { user } = setup();
    await launch(user, 'Verdania');
    await user.click(screen.getByRole('button', { name: 'replay mission' }));
    expect(screen.getByRole('heading', { name: 'Verdania' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Launch' })).toBeInTheDocument();
  });

  it('has no next planet on the last level', async () => {
    // Level 24 is the last since Region II (spec 18).
    const { user } = setup(completedUpTo(23));
    await launch(user, 'Xaugora');
    expect(screen.queryByRole('button', { name: 'go to next planet' })).not.toBeInTheDocument();
  });

  it('congratulates after the first completion of the last level', async () => {
    const { user } = setup(completedUpTo(11));
    await launch(user, 'Terminus');
    await user.click(screen.getByRole('button', { name: 'complete mission' }));
    await user.click(screen.getByRole('button', { name: 'leave mission' }));
    expect(screen.getByRole('heading', { name: 'Congratulations!' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to missions' }));
    expect(screen.getAllByRole('article')).toHaveLength(12);
  });

  it('does not congratulate twice', async () => {
    const { user } = setup(completedUpTo(12));
    // With level 12 done, the selector opens on Region II (spec 18.2).
    await user.click(screen.getByRole('tab', { name: /Known space/ }));
    await launch(user, 'Terminus');
    await user.click(screen.getByRole('button', { name: 'complete mission' }));
    await user.click(screen.getByRole('button', { name: 'leave mission' }));
    expect(screen.queryByRole('heading', { name: 'Congratulations!' })).not.toBeInTheDocument();
  });

  it('remembers the language', async () => {
    const { user, store } = setup();
    await user.click(screen.getByRole('button', { name: 'Español' }));
    expect(store.getSnapshot().settings.language).toBe('es');
  });

  it('applies and remembers the theme', async () => {
    const { user, store } = setup();
    expect(document.documentElement.dataset.theme).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('button', { name: 'Light' }));
    expect(store.getSnapshot().settings.theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('resets progress from Settings, after asking', async () => {
    const reset = vi.fn();
    const { user, store } = setup(completedUpTo(3));
    store.subscribe(reset);
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('button', { name: 'Reset progress' }));
    expect(store.getSnapshot().levels[1]).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Yes, erase everything' }));
    expect(store.getSnapshot().levels).toEqual({});
    expect(reset).toHaveBeenCalledOnce();
  });

  it('starts directly in a mission when asked to, for development', () => {
    const store = createSaveStore(
      createSaveStorage(null, createNewSave({ language: 'en', theme: 'dark' })),
    );
    renderWithI18n(<RootScreen webgl2 Mission={FakeMission} store={store} startLevelId={4} />);
    expect(screen.getByText('mission on Aridus')).toBeInTheDocument();
  });
});
