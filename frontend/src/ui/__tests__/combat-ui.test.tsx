import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { MissionHud } from '../MissionHud';
import { StorageScreen } from '../StorageScreen';
import { TouchControls } from '../TouchControls';
import type { HudView, PlanetHudView, StorageView } from '../view-types';

const planet: PlanetHudView = {
  altitude: 2,
  verticalSpeed: 0,
  impactSpeed: 0,
  safeImpact: 10,
  impactSafe: true,
  gravity: 1.3,
  propulsion: 'thrusters',
  fuelPercent: 40,
  fuelReservePercent: 25,
  batteryPercent: 50,
  laserPercent: 75,
  wind: null,
  compass: { kind: 'mineral', siteType: 'carried', distance: 62, angleDegrees: 10, held: true },
  mineralsCollected: 1,
  mineralsTotal: 4,
  cargoItems: 0,
};

const hud = (extra: Partial<PlanetHudView>): HudView => ({
  phase: 'SURFACE',
  planetName: 'Umbra',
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

describe('T-UI: combat in the HUD (spec 18.11)', () => {
  it('says that a carrier holds the mineral the compass points at', () => {
    renderWithI18n(<MissionHud view={hud({})} />);
    expect(screen.getByText(/held by a carrier/)).toBeInTheDocument();
  });

  it('shows the locked target with its HP and distance', () => {
    const combat = {
      target: { kind: 'sentinel' as const, hpPercent: 50, distance: 32 },
      lockedOn: false,
      relics: 0,
    };
    renderWithI18n(<MissionHud view={hud({ combat })} />);
    expect(screen.getByText('Target: sentinel · 50% · 32 m')).toBeInTheDocument();
  });

  it('warns while an alien is locking on the lander', () => {
    const combat = { target: null, lockedOn: true, relics: 0 };
    renderWithI18n(<MissionHud view={hud({ combat })} />);
    expect(screen.getByText('Locked on: move!')).toBeInTheDocument();
  });

  it('counts the relics in cargo', () => {
    const combat = { target: null, lockedOn: false, relics: 1 };
    renderWithI18n(<MissionHud view={hud({ combat })} />);
    expect(screen.getByText('Relics in cargo: 1 (unconfirmed)')).toBeInTheDocument();
  });
});

describe('T-UI: Relics in storage (spec 18.6)', () => {
  const view: StorageView = {
    minerals: [],
    modules: [],
    relics: [
      { id: 'umbra.power_cell', relicId: 'power_cell', planet: 'Umbra', found: true },
      { id: 'nimbara.disruptor_shard', relicId: 'disruptor_shard', planet: null, found: false },
    ],
  };

  it('lists the relics, unknown until found', async () => {
    renderWithI18n(<StorageScreen view={view} previews={{}} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Relics' }));
    expect(screen.getByRole('listitem', { name: 'Power Cell' })).toHaveTextContent(
      'Found on Umbra',
    );
    expect(screen.getAllByRole('listitem', { name: 'Unknown' })).toHaveLength(1);
  });

  it('has no Relics tab before Region II', () => {
    renderWithI18n(
      <StorageScreen view={{ minerals: [], modules: [] }} previews={{}} onClose={vi.fn()} />,
    );
    expect(screen.queryByRole('tab', { name: 'Relics' })).toBeNull();
  });
});

describe('T-UI: touch fire button (spec 18.11)', () => {
  const props = {
    showBoost: false,
    showLaser: true,
    showRadar: true,
    onRelease: vi.fn(),
    onPause: vi.fn(),
  };

  it('shows Fire only when the mission has aliens', () => {
    const { unmount } = renderWithI18n(<TouchControls {...props} onHold={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Fire' })).toBeNull();
    unmount();
    const onHold = vi.fn();
    renderWithI18n(<TouchControls {...props} showFire onHold={onHold} />);
    expect(screen.getByRole('button', { name: 'Fire' })).toBeInTheDocument();
  });
});
