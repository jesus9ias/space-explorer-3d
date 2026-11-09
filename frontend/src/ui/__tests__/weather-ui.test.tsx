import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { MissionHud } from '../MissionHud';
import type { HudView, PlanetHudView } from '../view-types';

const planet: PlanetHudView = {
  altitude: 2,
  verticalSpeed: 0,
  impactSpeed: 0,
  safeImpact: 10,
  impactSafe: true,
  gravity: 1.4,
  propulsion: 'thrusters',
  fuelPercent: 40,
  fuelReservePercent: 25,
  batteryPercent: 50,
  laserPercent: 75,
  wind: null,
  compass: null,
  mineralsCollected: 1,
  mineralsTotal: 4,
  cargoItems: 0,
};

const hud = (extra: Partial<PlanetHudView>): HudView => ({
  phase: 'SURFACE',
  planetName: 'Nimbara',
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

describe('T-UI: weather in the HUD (spec 18.11)', () => {
  it('shows the engine fault with the seconds left', () => {
    const weather = { faultSeconds: 4, strike: null };
    renderWithI18n(<MissionHud view={hud({ weather })} />);
    expect(screen.getByText('Engine fault: 4 s')).toBeInTheDocument();
  });

  it('shows the direction and distance of the next strike', () => {
    const weather = {
      faultSeconds: null,
      strike: { kind: 'lightning' as const, distance: 23, angleDegrees: 45 },
    };
    renderWithI18n(<MissionHud view={hud({ weather })} />);
    expect(screen.getByText('Strike incoming: 23 m')).toBeInTheDocument();
  });

  it('shows nothing under clear skies', () => {
    renderWithI18n(<MissionHud view={hud({ weather: null })} />);
    expect(screen.queryByText(/Engine fault/)).toBeNull();
    expect(screen.queryByText(/Strike incoming/)).toBeNull();
  });
});
