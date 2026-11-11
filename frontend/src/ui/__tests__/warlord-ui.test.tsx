import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { BriefingScreen } from '../BriefingScreen';
import { LevelSelectScreen } from '../LevelSelectScreen';
import { MissionHud } from '../MissionHud';
import type { BriefingView, HudView, LevelCardView, PlanetHudView } from '../view-types';

const planet: PlanetHudView = {
  altitude: 30,
  verticalSpeed: 0,
  impactSpeed: 0,
  safeImpact: 10,
  impactSafe: true,
  gravity: 2,
  propulsion: 'thrusters',
  fuelPercent: 40,
  fuelReservePercent: 25,
  batteryPercent: 50,
  laserPercent: 75,
  wind: null,
  compass: null,
  mineralsCollected: 6,
  mineralsTotal: 6,
  cargoItems: 0,
};

const hud = (extra: Partial<PlanetHudView>): HudView => ({
  phase: 'ESCAPE',
  planetName: 'Xaugora',
  hp: 3,
  maxHp: 3,
  shieldCharges: 0,
  orbit: null,
  planet: { ...planet, ...extra },
  prompt: null,
  underwater: false,
  entryFading: false,
  damageCount: 0,
});

const combat = { target: null, lockedOn: false, relics: 0 };

describe('T-UI: the Warlord on the HUD (spec 18.11)', () => {
  it('shows its HP as a bar, and its shield up', () => {
    renderWithI18n(
      <MissionHud
        view={hud({ combat: { ...combat, warlord: { hpPercent: 75, shield: 'up' } } })}
      />,
    );
    const bar = screen.getByRole('meter', { name: 'Warlord' });
    expect(bar).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByText('Shield up')).toBeInTheDocument();
  });

  it('says how long the shield stays down', () => {
    renderWithI18n(
      <MissionHud
        view={hud({
          combat: { ...combat, warlord: { hpPercent: 40, shield: 'down', shieldSeconds: 5 } },
        })}
      />,
    );
    expect(screen.getByText('Shield down: 5 s')).toBeInTheDocument();
  });
});

describe('T-UI: the briefing of level 24 (spec 18.6)', () => {
  const view: BriefingView = {
    levelId: 24,
    name: 'Xaugora',
    minerals: { surface: 2, underwater: 1, buried: 1, carried: 2 },
    fuel: 300,
    battery: 100,
    laser: 26,
    hp: 3,
    warlord: {
      canDefeat: false,
      shards: 2,
      lens: false,
      powerCells: 1,
      missingShards: 1,
      missingLens: true,
    },
  };

  it('says that the Warlord cannot be defeated, and names what is missing', () => {
    renderWithI18n(<BriefingScreen view={view} onLaunch={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText(/The Warlord cannot be defeated/)).toBeInTheDocument();
    expect(screen.getByText('Missing: 1 Disruptor Shard')).toBeInTheDocument();
    expect(screen.getByText('Missing: Prism Lens')).toBeInTheDocument();
    expect(screen.getByText('Power Cells: 1')).toBeInTheDocument();
  });

  it('says nothing is missing with every relic for the fight', () => {
    const ready = {
      ...view,
      warlord: {
        ...view.warlord!,
        canDefeat: true,
        shards: 3,
        lens: true,
        missingShards: 0,
        missingLens: false,
      },
    };
    renderWithI18n(<BriefingScreen view={ready} onLaunch={vi.fn()} onBack={vi.fn()} />);
    expect(screen.queryByText(/cannot be defeated/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Missing/)).not.toBeInTheDocument();
    expect(screen.getByText(/The disruptor is complete/)).toBeInTheDocument();
  });
});

describe('T-UI: the Warlord marker (spec 18.2)', () => {
  const card: LevelCardView = {
    levelId: 24,
    icon: '⚙️',
    designation: 'XG-66x',
    name: 'Xaugora',
    distanceLy: 270.9,
    gravity: 2,
    locked: false,
    stars: 2,
    bestScore: 9000,
    bestTime: 300,
    warlord: true,
  };

  it('marks the card in words, not only with a picture', () => {
    renderWithI18n(
      <LevelSelectScreen
        cards={[card]}
        language="en"
        onPlay={vi.fn()}
        onInfo={vi.fn()}
        onSettings={vi.fn()}
        onLanguageChange={vi.fn()}
      />,
    );
    const article = screen.getByRole('article', { name: 'Xaugora' });
    expect(article).toHaveAttribute('data-warlord', 'true');
    expect(screen.getByText('The Warlord waits here')).toBeInTheDocument();
  });
});
