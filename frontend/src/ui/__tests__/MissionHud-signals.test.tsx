import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { MissionHud } from '../MissionHud';
import type { HudView, PlanetHudView, SignalView } from '../view-types';

const planet: PlanetHudView = {
  altitude: 120,
  verticalSpeed: -7.5,
  impactSpeed: 8,
  safeImpact: 10,
  impactSafe: true,
  gravity: 1.3,
  propulsion: 'thrusters',
  fuelPercent: 40,
  fuelReservePercent: 25,
  batteryPercent: null,
  laserPercent: null,
  wind: null,
  compass: null,
  mineralsCollected: 1,
  mineralsTotal: 3,
  cargoItems: 0,
};

const view = (more: Partial<PlanetHudView>): HudView => ({
  phase: 'SURFACE',
  planetName: 'Verdania',
  hp: 2,
  maxHp: 3,
  shieldCharges: 0,
  orbit: null,
  planet: { ...planet, ...more },
  prompt: null,
  underwater: false,
  entryFading: false,
  damageCount: 0,
});

const located = (reachable: boolean): SignalView => ({
  kind: 'located',
  siteType: 'buried',
  distance: 42,
  angleDegrees: 10,
  reachable,
});

describe('T-UI: module signal in MissionHud', () => {
  it.each<[SignalView, string]>([
    [{ kind: 'none' }, 'No signals on this planet'],
    [{ kind: 'recovered' }, 'Module already recovered here'],
    [{ kind: 'unknown', reading: null, angleDegrees: null }, 'Unknown signal on the planet'],
    [{ kind: 'unknown', reading: 'weak', angleDegrees: null }, 'Unknown signal: weak'],
    [{ kind: 'unknown', reading: 'strong', angleDegrees: null }, 'Unknown signal: strong'],
    [located(true), 'Module: 42 m (buried)'],
  ])('shows %o', (signal, text) => {
    renderWithI18n(<MissionHud view={view({ signal })} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('shows nothing with no signal to report', () => {
    renderWithI18n(<MissionHud view={view({ signal: null })} />);
    expect(screen.queryByText(/signal|Module/i)).not.toBeInTheDocument();
  });

  it('says when a tool is missing', () => {
    const { unmount } = renderWithI18n(<MissionHud view={view({ signal: located(true) })} />);
    expect(screen.queryByText('Needs a tool you do not have yet')).not.toBeInTheDocument();
    unmount();
    renderWithI18n(<MissionHud view={view({ signal: located(false) })} />);
    expect(screen.getByText('Needs a tool you do not have yet')).toBeInTheDocument();
  });

  it('draws an arrow only when there is a direction', () => {
    const unknown: SignalView = { kind: 'unknown', reading: 'weak', angleDegrees: null };
    const { container, unmount } = renderWithI18n(<MissionHud view={view({ signal: unknown })} />);
    expect(container.querySelector('.hud-arrow')).toBeNull();
    unmount();
    const withAngle: SignalView = { ...unknown, angleDegrees: 30 };
    const second = renderWithI18n(<MissionHud view={view({ signal: withAngle })} />);
    expect(second.container.querySelector('.hud-arrow')).toHaveStyle({
      transform: 'rotate(30deg)',
    });
  });

  it('keeps the last distance to a buried mineral', () => {
    renderWithI18n(<MissionHud view={view({ mineralEcho: { metres: 90, angleDegrees: null } })} />);
    expect(screen.getByText('Buried mineral: ~90 m')).toBeInTheDocument();
  });

  it('follows the language', () => {
    renderWithI18n(
      <MissionHud
        view={view({ signal: { kind: 'unknown', reading: 'strong', angleDegrees: null } })}
      />,
      'es',
    );
    expect(screen.getByText('Señal desconocida: fuerte')).toBeInTheDocument();
  });
});
