import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { AchievementsScreen } from '../AchievementsScreen';
import { AchievementToasts } from '../AchievementToasts';
import { LeaderboardScreen } from '../LeaderboardScreen';
import { LevelSelectScreen } from '../LevelSelectScreen';
import { ResultScreen } from '../ResultScreen';
import { SettingsScreen } from '../SettingsScreen';
import type {
  AchievementsView,
  CompleteSummaryView,
  LeaderboardView,
  ResultView,
} from '../view-types';

const complete: ResultView = {
  kind: 'complete',
  collected: 2,
  required: 2,
  seconds: 150,
  hp: 3,
  fuelPercent: 40,
  itemsLost: 0,
};

const summary: CompleteSummaryView = {
  rows: [
    { key: 'base', value: 0, points: 1000 },
    { key: 'minerals', value: 2, points: 300 },
    { key: 'items', value: 1, points: 200 },
    { key: 'fuel', value: 40, points: 200 },
    { key: 'hp', value: 3, points: 600 },
    { key: 'time', value: 30, points: 150 },
  ],
  total: 2450,
  stars: 3,
  records: { score: true, time: false, stars: false, topRank: 2 },
  minerals: [{ kind: 'verdanite', amount: 2 }],
  modules: ['fuel_tank_1'],
  achievements: ['first_steps'],
  tools: ['laser'],
};

function renderResult(view: ResultView = complete, given?: CompleteSummaryView) {
  renderWithI18n(<ResultScreen view={view} summary={given} onRestart={vi.fn()} onExit={vi.fn()} />);
}

describe('T-UI: ResultScreen with a score', () => {
  it('shows each component, the total and the stars', () => {
    renderResult(complete, summary);
    const rows = within(screen.getByRole('list', { name: 'Score' }));
    expect(rows.getByText('Mission completed')).toBeInTheDocument();
    expect(rows.getByText('+1000')).toBeInTheDocument();
    expect(rows.getByText('Minerals (2)')).toBeInTheDocument();
    expect(rows.getByText('Modules in cargo (1)')).toBeInTheDocument();
    expect(rows.getByText('Fuel left (40%)')).toBeInTheDocument();
    expect(rows.getByText('HP left (3)')).toBeInTheDocument();
    expect(rows.getByText('Under par (30 s)')).toBeInTheDocument();
    expect(screen.getByText('Total:').parentElement).toHaveTextContent('Total: 2450');
    expect(screen.getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument();
  });

  it('marks only the records that were beaten', () => {
    renderResult(complete, summary);
    expect(screen.getByText('New best score')).toBeInTheDocument();
    expect(screen.queryByText('New best time')).not.toBeInTheDocument();
    expect(screen.queryByText('New best stars')).not.toBeInTheDocument();
    expect(screen.getByText('Top run #2')).toBeInTheDocument();
  });

  it('lists what was committed, earned and unlocked', () => {
    renderResult(complete, summary);
    expect(screen.getByText('Recovered: Verdanite ×2')).toBeInTheDocument();
    expect(screen.getByText('New module: Aux Fuel Tank Mk I')).toBeInTheDocument();
    expect(screen.getByText('Achievement: First Steps')).toBeInTheDocument();
    expect(screen.getByText('New tool: Laser')).toBeInTheDocument();
  });

  it('shows no records with none to show', () => {
    renderResult(complete, {
      ...summary,
      records: { score: false, time: false, stars: false, topRank: null },
    });
    expect(screen.queryByText(/New best/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Top run/)).not.toBeInTheDocument();
  });

  it('ignores a score on a failed mission', () => {
    renderResult({ kind: 'failed', cause: 'crash', mineralsLost: 0, itemsLost: 0 }, summary);
    expect(screen.queryByText('Total: 2450')).not.toBeInTheDocument();
    expect(screen.getByText('Mission failed')).toBeInTheDocument();
  });
});

describe('T-UI: LeaderboardScreen', () => {
  const view: LeaderboardView = {
    levels: [{ slug: 'verdania', planet: 'Verdania', bestScore: 2450, bestTime: 150, stars: 2 }],
    topRuns: [
      { rank: 1, score: 2450, planet: 'Verdania', time: 150, date: '2026-11-04', player: 'Ana' },
    ],
    campaignTotal: 2450,
  };

  it('shows results by level, the top runs and the total', () => {
    renderWithI18n(<LeaderboardScreen view={view} onClose={vi.fn()} />);
    const levels = within(screen.getByRole('table', { name: 'Best by planet' }));
    const row = within(levels.getByRole('row', { name: /Verdania/ }));
    expect(row.getByText('2450')).toBeInTheDocument();
    expect(row.getByText('150 s')).toBeInTheDocument();
    expect(row.getByRole('img', { name: '2 of 3 stars' })).toBeInTheDocument();
    const top = within(screen.getByRole('table', { name: 'Top runs' }));
    expect(top.getByText('Ana')).toBeInTheDocument();
    expect(top.getByText('2026-11-04')).toBeInTheDocument();
    expect(screen.getByText('Campaign total:').parentElement).toHaveTextContent(
      'Campaign total: 2450',
    );
  });

  it('explains an empty board', () => {
    renderWithI18n(
      <LeaderboardScreen view={{ levels: [], topRuns: [], campaignTotal: 0 }} onClose={vi.fn()} />,
    );
    expect(screen.getByText('Complete a mission to get on the board.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('closes with the button and with Escape', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithI18n(<LeaderboardScreen view={view} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('T-UI: AchievementsScreen', () => {
  const view: AchievementsView = {
    earned: 1,
    total: 3,
    items: [
      { id: 'first_steps', concealed: false, date: '2026-11-04' },
      { id: 'feather', concealed: false, date: null },
      { id: 'hopper', concealed: true, date: null },
    ],
  };

  it('shows the count and an earned achievement with its date', () => {
    renderWithI18n(<AchievementsScreen view={view} onClose={vi.fn()} />);
    expect(screen.getByText('1 of 3 earned')).toBeInTheDocument();
    const item = within(screen.getByRole('listitem', { name: 'First Steps' }));
    expect(item.getByText('Complete the first planet')).toBeInTheDocument();
    expect(item.getByText('Earned 2026-11-04')).toBeInTheDocument();
  });

  it('marks a locked achievement', () => {
    renderWithI18n(<AchievementsScreen view={view} onClose={vi.fn()} />);
    expect(screen.getByRole('listitem', { name: 'Feather Touch' })).toHaveAttribute(
      'data-earned',
      'false',
    );
  });

  it('conceals a hidden one', () => {
    renderWithI18n(<AchievementsScreen view={view} onClose={vi.fn()} />);
    expect(screen.getByRole('listitem', { name: '???' })).toBeInTheDocument();
    expect(screen.queryByText('Frog')).not.toBeInTheDocument();
  });

  it('closes', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithI18n(<AchievementsScreen view={view} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('T-UI: AchievementToasts', () => {
  it('announces each achievement by name, without taking the focus', () => {
    renderWithI18n(
      <AchievementToasts
        toasts={[
          { key: 1, id: 'first_steps' },
          { key: 2, id: 'hopper' },
        ]}
      />,
    );
    expect(screen.getByRole('status')).toBeInTheDocument();
    const toasts = screen.getAllByTestId('achievement-toast');
    expect(toasts[0]).toHaveTextContent('First Steps');
    expect(toasts[1]).toHaveTextContent('Frog');
    expect(document.activeElement).toBe(document.body);
  });

  it('draws nothing visible with no toasts', () => {
    renderWithI18n(<AchievementToasts toasts={[]} />);
    expect(screen.queryByTestId('achievement-toast')).not.toBeInTheDocument();
  });
});

describe('T-UI: the way to these screens', () => {
  it('opens the leaderboard and the achievements from the selector', async () => {
    const onLeaderboard = vi.fn();
    const onAchievements = vi.fn();
    const user = userEvent.setup();
    renderWithI18n(
      <LevelSelectScreen
        cards={[]}
        language="en"
        onPlay={vi.fn()}
        onInfo={vi.fn()}
        onSettings={vi.fn()}
        onLanguageChange={vi.fn()}
        onLeaderboard={onLeaderboard}
        onAchievements={onAchievements}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Leaderboard' }));
    await user.click(screen.getByRole('button', { name: 'Achievements' }));
    expect(onLeaderboard).toHaveBeenCalledOnce();
    expect(onAchievements).toHaveBeenCalledOnce();
  });
});

describe('T-UI: the player name in Settings', () => {
  function setup(playerName = 'Explorer') {
    const onPlayerNameChange = vi.fn();
    renderWithI18n(
      <SettingsScreen
        language="en"
        theme="dark"
        playerName={playerName}
        onPlayerNameChange={onPlayerNameChange}
        onLanguageChange={vi.fn()}
        onThemeChange={vi.fn()}
        onReset={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    return { onPlayerNameChange, input: screen.getByRole('textbox', { name: 'Player name' }) };
  }

  it('shows the name, limited to 16 characters', () => {
    const { input } = setup('Ana');
    expect(input).toHaveValue('Ana');
    expect(input).toHaveAttribute('maxlength', '16');
  });

  it('reports each change', async () => {
    const user = userEvent.setup();
    const { input, onPlayerNameChange } = setup('An');
    await user.type(input, 'a');
    expect(onPlayerNameChange).toHaveBeenLastCalledWith('Ana');
  });

  it('goes back to the saved name when left empty', async () => {
    const user = userEvent.setup();
    const { input } = setup('Ana');
    await user.clear(input);
    expect(input).toHaveValue('');
    await user.tab();
    expect(input).toHaveValue('Ana');
  });
});
