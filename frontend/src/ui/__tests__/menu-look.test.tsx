import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { AchievementsScreen } from '../AchievementsScreen';
import { AchievementToasts } from '../AchievementToasts';
import { BriefingScreen } from '../BriefingScreen';
import { ControlsHelp } from '../ControlsHelp';
import { LeaderboardScreen } from '../LeaderboardScreen';
import { LevelSelectScreen } from '../LevelSelectScreen';
import { PauseMenu } from '../PauseMenu';
import { PlanetDossier } from '../PlanetDossier';
import { ResultScreen } from '../ResultScreen';
import { ScoreSummary } from '../ScoreSummary';
import { SettingsScreen } from '../SettingsScreen';
import { StorageScreen } from '../StorageScreen';
import type {
  AchievementsView,
  BriefingView,
  CampaignView,
  CompleteSummaryView,
  DossierView,
  LevelCardView,
  LeaderboardView,
  LoadoutView,
  StorageView,
} from '../view-types';

const card = (over: Partial<LevelCardView>): LevelCardView => ({
  levelId: 1,
  icon: '🌿',
  worldType: 'verdant',
  designation: 'XR-12d',
  name: 'Verdania',
  distanceLy: 4.2,
  gravity: 0.5,
  locked: false,
  stars: 2,
  bestScore: 2450,
  bestTime: 150,
  ...over,
});

const campaign: CampaignView = {
  done: 1,
  total: 3,
  stars: 2,
  maxStars: 9,
  nextLevelId: 2,
  route: [
    { levelId: 1, name: 'Verdania', state: 'done' },
    { levelId: 2, name: 'Ferrum', state: 'current' },
    { levelId: 3, name: 'Glacius', state: 'upcoming' },
  ],
};

function renderSelect(cards: LevelCardView[] = [card({})]) {
  return renderWithI18n(
    <LevelSelectScreen
      cards={cards}
      campaign={campaign}
      language="en"
      onPlay={vi.fn()}
      onInfo={vi.fn()}
      onSettings={vi.fn()}
      onStorage={vi.fn()}
      onLeaderboard={vi.fn()}
      onAchievements={vi.fn()}
      onReplayIntro={vi.fn()}
      onLanguageChange={vi.fn()}
    />,
  );
}

describe('T-UI: LevelSelectScreen, spec 7.2 and 11.1', () => {
  it('summarizes the campaign', () => {
    renderSelect();
    expect(screen.getByText('1 of 3 planets completed · 2 of 9 stars')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Missions' })).toBeInTheDocument();
  });

  it('names the route in order, with no numbers, and marks the current step', () => {
    renderSelect();
    const route = screen.getByRole('list', { name: 'Campaign route' });
    const steps = within(route).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual(['Verdania', 'Ferrum', 'Glacius']);
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(steps[0]).not.toHaveAttribute('aria-current');
  });

  it('has no campaign summary when given none', () => {
    renderWithI18n(
      <LevelSelectScreen
        cards={[card({})]}
        language="en"
        onPlay={vi.fn()}
        onInfo={vi.fn()}
        onSettings={vi.fn()}
        onLanguageChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('list', { name: 'Campaign route' })).toBeNull();
  });

  it('has one DOM: each menu entry exists once', () => {
    renderSelect();
    for (const name of ['Storage', 'Leaderboard', 'Achievements', 'Settings', 'Replay intro']) {
      expect(screen.getAllByRole('button', { name })).toHaveLength(1);
    }
  });

  it('marks Missions as the current place, which is not a button', () => {
    const { container } = renderSelect();
    expect(screen.queryByRole('button', { name: 'Missions' })).toBeNull();
    const marker = container.querySelector('[aria-current="page"]');
    expect(marker).toHaveTextContent('Missions');
  });

  it('puts Replay intro after the cards', () => {
    renderSelect();
    const lastCard = screen.getByRole('article');
    const replay = screen.getByRole('button', { name: 'Replay intro' });
    expect(
      lastCard.compareDocumentPosition(replay) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('draws an orb and no emoji', () => {
    const { container } = renderSelect();
    expect(container.querySelector('article [data-world="verdant"]')).not.toBeNull();
    expect(container.textContent).not.toContain('🌿');
  });

  it('marks the current card', () => {
    renderSelect([card({ current: true })]);
    expect(screen.getByRole('article')).toHaveAttribute('data-current', 'true');
  });

  it('draws a locked orb and no emoji lock on a locked card', () => {
    const { container } = renderSelect([card({ locked: true })]);
    expect(container.querySelector('article .planet-orb--locked')).not.toBeNull();
    expect(container.textContent).not.toContain('🔒');
  });

  it('keeps the icons out of the button names', () => {
    renderSelect();
    expect(screen.getByRole('button', { name: 'Play' }).textContent).toBe('Play');
    expect(screen.getByRole('button', { name: 'Info' }).textContent).toBe('Info');
  });
});

describe('T-UI: achievements, spec 7.9 and 11.1', () => {
  const view: AchievementsView = {
    earned: 1,
    total: 3,
    items: [
      { id: 'first_steps', concealed: false, date: '2026-11-04' },
      { id: 'feather', concealed: false, date: null },
      { id: 'hopper', concealed: true, date: null },
    ],
    tiers: [
      { tier: 'bronze', earned: 1, total: 7 },
      { tier: 'silver', earned: 0, total: 7 },
      { tier: 'gold', earned: 0, total: 4 },
    ],
  };

  it('shows the state of each in words, and its shield', () => {
    const { container } = renderWithI18n(<AchievementsScreen view={view} onClose={vi.fn()} />);
    const locked = screen.getByRole('listitem', { name: 'Feather Touch' });
    expect(within(locked).getByText('Locked')).toBeInTheDocument();
    expect(locked.querySelector('.shield--locked')).not.toBeNull();
    expect(container.querySelector('.shield--earned')).not.toBeNull();
    expect(container.querySelector('.shield--hidden')).not.toBeNull();
  });

  it('counts by tier', () => {
    renderWithI18n(<AchievementsScreen view={view} onClose={vi.fn()} />);
    expect(screen.getByText('Bronze')).toBeInTheDocument();
    expect(screen.getByText('1/7')).toBeInTheDocument();
    expect(screen.getByText('Gold')).toBeInTheDocument();
    expect(screen.getByText('0/4')).toBeInTheDocument();
  });

  it('has a toast with a shield, and the same text', () => {
    const { container } = renderWithI18n(
      <AchievementToasts toasts={[{ key: 1, id: 'feather' }]} />,
    );
    expect(container.querySelector('[data-testid="achievement-toast"] .shield')).not.toBeNull();
    expect(screen.getByTestId('achievement-toast')).toHaveTextContent('Feather Touch');
  });

  it('shows a shield on the gain row of the result', () => {
    const summary: CompleteSummaryView = {
      rows: [],
      total: 100,
      stars: 1,
      records: { score: false, time: false, stars: false, topRank: null },
      minerals: [],
      modules: [],
      achievements: ['first_steps'],
      tools: [],
    };
    renderWithI18n(<ScoreSummary summary={summary} />);
    const row = screen.getByText('Achievement: First Steps').closest('li')!;
    expect(row.querySelector('.shield')).not.toBeNull();
  });
});

describe('T-UI: settings, spec 11.1', () => {
  const base = {
    language: 'en',
    theme: 'dark',
    onLanguageChange: vi.fn(),
    onThemeChange: vi.fn(),
    onReset: vi.fn(),
    onClose: vi.fn(),
  } as const;

  it('shows the volume as a number, outside the name of the slider', () => {
    renderWithI18n(<SettingsScreen {...base} musicVolume={0.7} sfxVolume={0.85} />);
    expect(screen.getByRole('slider', { name: 'Music' })).toHaveValue('70');
    expect(screen.getByText('70')).toBeInTheDocument();
    expect(screen.getByText('85')).toBeInTheDocument();
  });

  it('explains what reset does', () => {
    renderWithI18n(<SettingsScreen {...base} />);
    expect(screen.getByText(/You will be asked to confirm/)).toBeInTheDocument();
  });
});

describe('T-UI: storage, spec 7.5', () => {
  const view: StorageView = {
    minerals: [],
    modules: [
      { id: 'gyro', found: true, planet: 'Ferrum', equipped: false },
      { id: 'shield_1', found: false, planet: null, equipped: false },
    ],
  };

  it('shows the family of a module only once it is known', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    renderWithI18n(<StorageScreen view={view} previews={{}} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Modules' }));
    expect(
      screen
        .getByRole('listitem', { name: 'Gyro Stabilizer' })
        .querySelector('[data-family="flight"]'),
    ).not.toBeNull();
    expect(
      screen.getByRole('listitem', { name: 'Unknown' }).querySelector('[data-family]'),
    ).toBeNull();
  });
});

describe('T-UI: dossier and leaderboard, D-41', () => {
  it('has an orb in the dossier, and label and value apart', () => {
    const view: DossierView = {
      slug: 'verdania',
      icon: '🌿',
      worldType: 'verdant',
      designation: 'XR-12d',
      name: 'Verdania',
      distanceLy: 4.2,
      massEarths: 0.8,
      gravity: 0.5,
      locked: false,
      results: {
        completions: 2,
        stars: 3,
        bestScore: 2450,
        bestTime: 150,
        mineralsFound: 4,
        itemsFound: 1,
        itemsTotal: 2,
      },
    };
    const { container } = renderWithI18n(<PlanetDossier view={view} onClose={vi.fn()} />);
    expect(container.querySelector('[data-world="verdant"]')).not.toBeNull();
    expect(screen.getByText('Best time')).toBeInTheDocument();
    expect(screen.getByText('150 s')).toBeInTheDocument();
    expect(container.textContent).not.toContain('🌿');
  });

  it('keeps the campaign total readable as one phrase', () => {
    const view: LeaderboardView = {
      levels: [{ slug: 'verdania', planet: 'Verdania', bestScore: 2450, bestTime: 150, stars: 2 }],
      topRuns: [],
      campaignTotal: 2450,
    };
    const { container } = renderWithI18n(<LeaderboardScreen view={view} onClose={vi.fn()} />);
    expect(container.querySelector('.score-total')).toHaveTextContent('Campaign total: 2450');
  });
});

describe('T-UI: briefing, spec 11.1', () => {
  const view: BriefingView = {
    levelId: 1,
    name: 'Verdania',
    minerals: { surface: 2, underwater: 0, buried: 0 },
    fuel: 60,
    battery: null,
    laser: null,
    hp: 3,
  };
  const loadout: LoadoutView = {
    isEmpty: false,
    used: 1,
    slots: 3,
    modules: [
      { id: 'gyro', equipped: true, recommended: true, noEffect: false, canToggle: true },
      { id: 'shocks', equipped: false, recommended: false, noEffect: false, canToggle: true },
    ],
  };

  it('stays a page, with an orb when it is given a world', () => {
    const { container } = renderWithI18n(
      <BriefingScreen view={view} worldType="verdant" onLaunch={vi.fn()} onBack={vi.fn()} />,
    );
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(container.querySelector('[data-world="verdant"]')).not.toBeNull();
  });

  it('has slot pips that a screen reader skips, and keeps the text', () => {
    const { container } = renderWithI18n(
      <BriefingScreen view={view} loadout={loadout} onLaunch={vi.fn()} onBack={vi.fn()} />,
    );
    const pips = container.querySelector('.slot-pips');
    expect(pips).toHaveAttribute('aria-hidden', 'true');
    expect(pips?.querySelectorAll('[data-on="true"]')).toHaveLength(1);
    expect(screen.getByText('Slots: 1 / 3')).toBeInTheDocument();
  });

  it('has no pips with an empty loadout', () => {
    const { container } = renderWithI18n(
      <BriefingScreen
        view={view}
        loadout={{ isEmpty: true, used: 0, slots: 3, modules: [] }}
        onLaunch={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(container.querySelector('.slot-pips')).toBeNull();
  });
});

describe('T-UI: overlays over the mission, D-39', () => {
  const failed = { kind: 'failed', cause: 'crash', mineralsLost: 0, itemsLost: 0 } as const;
  const complete = {
    kind: 'complete',
    collected: 2,
    required: 2,
    seconds: 100,
    hp: 3,
    fuelPercent: 40,
    itemsLost: 0,
  } as const;

  it.each([
    ['pause', <PauseMenu onContinue={vi.fn()} onRestart={vi.fn()} onExit={vi.fn()} />],
    ['controls', <ControlsHelp onClose={vi.fn()} />],
    ['result', <ResultScreen view={failed} onRestart={vi.fn()} onExit={vi.fn()} />],
  ])('%s is always night', (_name, element) => {
    renderWithI18n(element);
    expect(screen.getByRole('dialog').closest('.night')).not.toBeNull();
  });

  it('writes the keys of the controls as kbd', () => {
    const { container } = renderWithI18n(<ControlsHelp onClose={vi.fn()} />);
    expect(container.querySelectorAll('kbd').length).toBeGreaterThan(0);
  });

  it('focuses Next planet when there is one', () => {
    renderWithI18n(
      <ResultScreen view={complete} onRestart={vi.fn()} onExit={vi.fn()} onNext={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Next planet' })).toHaveFocus();
  });

  it('makes Back to missions the primary on the last planet', () => {
    renderWithI18n(<ResultScreen view={complete} onRestart={vi.fn()} onExit={vi.fn()} />);
    const back = screen.getByRole('button', { name: 'Back to missions' });
    expect(back).toHaveFocus();
    expect(back).toHaveClass('button--primary');
    expect(screen.queryByRole('button', { name: 'Next planet' })).toBeNull();
  });

  it('makes Restart the primary on a failed mission', () => {
    renderWithI18n(<ResultScreen view={failed} onRestart={vi.fn()} onExit={vi.fn()} />);
    const restart = screen.getByRole('button', { name: 'Restart' });
    expect(restart).toHaveFocus();
    expect(restart).toHaveClass('button--primary');
  });

  it('pops the stars of a complete mission', () => {
    const summary: CompleteSummaryView = {
      rows: [],
      total: 100,
      stars: 2,
      records: { score: false, time: false, stars: false, topRank: null },
      minerals: [],
      modules: [],
      achievements: [],
      tools: [],
    };
    const { container } = renderWithI18n(
      <ResultScreen view={complete} summary={summary} onRestart={vi.fn()} onExit={vi.fn()} />,
    );
    expect(container.querySelector('.stars--pop')).not.toBeNull();
  });
});

describe('T-UI: one Close per dialog, spec 11.1', () => {
  const dossier: DossierView = {
    slug: 'verdania',
    icon: '🌿',
    designation: 'XR-12d',
    name: 'Verdania',
    distanceLy: 4.2,
    massEarths: 0.8,
    gravity: 0.5,
    locked: true,
    results: null,
  };

  it.each([
    ['dossier', <PlanetDossier view={dossier} onClose={vi.fn()} />],
    [
      'storage',
      <StorageScreen view={{ minerals: [], modules: [] }} previews={{}} onClose={vi.fn()} />,
    ],
    [
      'achievements',
      <AchievementsScreen view={{ earned: 0, total: 0, items: [] }} onClose={vi.fn()} />,
    ],
    [
      'leaderboard',
      <LeaderboardScreen view={{ levels: [], topRuns: [], campaignTotal: 0 }} onClose={vi.fn()} />,
    ],
  ])('%s', (_name, element) => {
    renderWithI18n(element);
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1);
  });
});
