import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { MissionHud } from '../MissionHud';
import type { HudView, PlanetHudView } from '../view-types';

const base: HudView = {
  phase: 'ORBIT',
  planetName: 'Verdania',
  hp: 2,
  maxHp: 3,
  shieldCharges: 0,
  orbit: null,
  planet: null,
  prompt: null,
  underwater: false,
  entryFading: false,
  damageCount: 0,
};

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
  batteryPercent: 50,
  laserPercent: 75,
  wind: { strength: 4.5, angleDegrees: 30 },
  compass: { kind: 'mineral', siteType: 'buried', distance: 62, angleDegrees: 10 },
  mineralsCollected: 1,
  mineralsTotal: 3,
  cargoItems: 0,
};

describe('T-UI: MissionHud', () => {
  it('shows HP, planet and phase', () => {
    renderWithI18n(<MissionHud view={base} />);
    expect(screen.getByText('HP 2 / 3')).toBeInTheDocument();
    expect(screen.getByText(/Verdania/)).toHaveTextContent('Verdania · Orbit');
  });

  it('shows shield charges only when there are some', () => {
    const { unmount } = renderWithI18n(<MissionHud view={base} />);
    expect(screen.queryByText(/Shield/)).not.toBeInTheDocument();
    unmount();
    renderWithI18n(<MissionHud view={{ ...base, shieldCharges: 2 }} />);
    expect(screen.getByText('Shield 2')).toBeInTheDocument();
  });

  it('shows the distance and boost in orbit', () => {
    const view = { ...base, orbit: { progressPercent: 42, boosting: true } };
    renderWithI18n(<MissionHud view={view} />);
    expect(screen.getByText('Distance to atmosphere: 42%')).toBeInTheDocument();
    expect(screen.getByText('Boost')).toBeInTheDocument();
  });

  it('shows the flight numbers on the planet', () => {
    renderWithI18n(<MissionHud view={{ ...base, phase: 'DESCENT', planet }} />);
    expect(screen.getByText('Altitude: 120 m')).toBeInTheDocument();
    expect(screen.getByText('Vertical speed: -7.5 m/s')).toBeInTheDocument();
    expect(screen.getByText('Gravity: 1.3x')).toBeInTheDocument();
    expect(screen.getByText('Thrusters')).toBeInTheDocument();
  });

  it('labels the impact speed in words, not only in color', () => {
    const { unmount } = renderWithI18n(<MissionHud view={{ ...base, planet }} />);
    expect(screen.getByText('Impact: 8 m/s (limit 10): safe')).toBeInTheDocument();
    unmount();
    const unsafe = { ...planet, impactSpeed: 12, impactSafe: false };
    renderWithI18n(<MissionHud view={{ ...base, planet: unsafe }} />);
    expect(screen.getByText('Impact: 12 m/s (limit 10): too fast')).toBeInTheDocument();
  });

  it('shows gauges as meters, with the escape reserve on the fuel gauge', () => {
    renderWithI18n(<MissionHud view={{ ...base, planet }} />);
    expect(screen.getByRole('meter', { name: 'Fuel' })).toHaveAttribute('aria-valuenow', '40');
    expect(screen.getByRole('meter', { name: 'Battery' })).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByRole('meter', { name: 'Laser' })).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByTitle('Fuel needed to escape')).toHaveStyle({ left: '25%' });
  });

  it('hides the battery and laser when the tool is not available', () => {
    const none = { ...planet, batteryPercent: null, laserPercent: null };
    renderWithI18n(<MissionHud view={{ ...base, planet: none }} />);
    expect(screen.queryByRole('meter', { name: 'Battery' })).not.toBeInTheDocument();
    expect(screen.queryByRole('meter', { name: 'Laser' })).not.toBeInTheDocument();
  });

  it('shows the wind when there is a reading', () => {
    const { unmount } = renderWithI18n(<MissionHud view={{ ...base, planet }} />);
    expect(screen.getByText('Wind 4.5')).toBeInTheDocument();
    unmount();
    renderWithI18n(<MissionHud view={{ ...base, planet: { ...planet, wind: null } }} />);
    expect(screen.queryByText(/Wind/)).not.toBeInTheDocument();
  });

  it.each([
    [planet.compass, '62 m (buried)'],
    [{ kind: 'use-radar' } as const, 'Use radar'],
    [{ kind: 'escape', metresLeft: 300 } as const, '300 m to escape'],
  ])('shows the compass %o', (compass, text) => {
    renderWithI18n(<MissionHud view={{ ...base, planet: { ...planet, compass } }} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('shows the minerals and marks cargo as unconfirmed', () => {
    const cargo = { ...planet, cargoItems: 1 };
    renderWithI18n(<MissionHud view={{ ...base, planet: cargo }} />);
    expect(screen.getByText('Minerals: 1 / 3')).toBeInTheDocument();
    expect(screen.getByText('Cargo: 1 item (unconfirmed)')).toBeInTheDocument();
  });

  it('shows the prompt with its values', () => {
    const view = { ...base, prompt: { key: 'escapeClimb', params: { metres: 43 } } };
    renderWithI18n(<MissionHud view={view} />);
    expect(screen.getByText('Keep climbing: 43 m to escape')).toBeInTheDocument();
  });

  it('follows the language', () => {
    renderWithI18n(<MissionHud view={{ ...base, planet }} />, 'es');
    expect(screen.getByText('Altitud: 120 m')).toBeInTheDocument();
  });
});
