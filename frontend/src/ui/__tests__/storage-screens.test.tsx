import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { BriefingScreen } from '../BriefingScreen';
import { LevelSelectScreen } from '../LevelSelectScreen';
import { PlanetDossier } from '../PlanetDossier';
import { StorageScreen } from '../StorageScreen';
import type { BriefingView, LoadoutView, StorageView } from '../view-types';

const storage: StorageView = {
  minerals: [
    { kind: 'verdanite', planet: 'Verdania', found: true, count: 6 },
    { kind: 'ferrumite', planet: 'Ferrum', found: false, count: 0 },
  ],
  modules: [
    { id: 'fuel_tank_1', found: true, planet: 'Verdania', equipped: true },
    { id: 'gyro', found: false, planet: null, equipped: false },
  ],
};

describe('T-UI: StorageScreen', () => {
  const setup = (previews = {}) => {
    const onClose = vi.fn();
    renderWithI18n(<StorageScreen view={storage} previews={previews} onClose={onClose} />);
    return { onClose, user: userEvent.setup() };
  };

  it('shows a found mineral with its name, lore, planet and count', () => {
    setup();
    const found = within(screen.getByRole('listitem', { name: 'Verdanite' }));
    expect(found.getByText(/sap/)).toBeInTheDocument();
    expect(found.getByText('From Verdania')).toBeInTheDocument();
    expect(found.getByText('Recovered: 6')).toBeInTheDocument();
  });

  it('shows an unknown mineral as a silhouette, with no name or lore', () => {
    setup();
    const unknown = screen.getAllByRole('listitem', { name: 'Unknown' })[0]!;
    expect(unknown).toHaveAttribute('data-silhouette', 'true');
    expect(within(unknown).queryByText(/Ferrumite/)).not.toBeInTheDocument();
    expect(within(unknown).queryByText(/Ferrum/)).not.toBeInTheDocument();
  });

  it('shows the preview it is given', () => {
    setup({ verdanite: 'data:image/png;base64,AAAA' });
    const found = within(screen.getByRole('listitem', { name: 'Verdanite' }));
    expect(found.getByRole('img', { hidden: true })).toHaveAttribute(
      'src',
      'data:image/png;base64,AAAA',
    );
  });

  it('has a tab for modules, with effect, origin and equipped state', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('tab', { name: 'Modules' }));
    const found = within(screen.getByRole('listitem', { name: 'Aux Fuel Tank Mk I' }));
    expect(found.getByText('+15 fuel')).toBeInTheDocument();
    expect(found.getByText('Found on Verdania')).toBeInTheDocument();
    expect(found.getByText('Equipped')).toBeInTheDocument();
  });

  it('shows an unknown module as a silhouette', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('tab', { name: 'Modules' }));
    const unknown = screen.getByRole('listitem', { name: 'Unknown' });
    expect(unknown).toHaveAttribute('data-silhouette', 'true');
    expect(within(unknown).queryByText(/wind/)).not.toBeInTheDocument();
  });

  it('marks the open tab', async () => {
    const { user } = setup();
    expect(screen.getByRole('tab', { name: 'Minerals' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('tab', { name: 'Modules' }));
    expect(screen.getByRole('tab', { name: 'Modules' })).toHaveAttribute('aria-selected', 'true');
  });

  it('closes with the button and with Escape', async () => {
    const { onClose, user } = setup();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('T-UI: the loadout in the briefing', () => {
  const view: BriefingView = {
    levelId: 4,
    name: 'Aridus',
    minerals: { surface: 3, underwater: 0, buried: 0 },
    fuel: 90,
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
      { id: 'battery_1', equipped: false, recommended: false, noEffect: true, canToggle: true },
      { id: 'shocks', equipped: false, recommended: false, noEffect: false, canToggle: false },
    ],
  };
  const setup = (given = loadout) => {
    const onToggleModule = vi.fn();
    renderWithI18n(
      <BriefingScreen
        view={view}
        loadout={given}
        onToggleModule={onToggleModule}
        onLaunch={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    return onToggleModule;
  };

  it('shows the slots in use', () => {
    setup();
    expect(screen.getByText('Slots: 1 / 3')).toBeInTheDocument();
  });

  it('equips a module, and marks what is equipped', async () => {
    const onToggleModule = setup();
    expect(screen.getByRole('button', { name: /Gyro Stabilizer/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.setup().click(screen.getByRole('button', { name: /Battery Cell Mk I/ }));
    expect(onToggleModule).toHaveBeenCalledWith('battery_1');
  });

  it('marks recommended modules, in words', () => {
    setup();
    expect(screen.getByRole('button', { name: /Gyro Stabilizer/ })).toHaveTextContent(
      'Recommended',
    );
  });

  it('marks modules with no effect here, in words', () => {
    setup();
    expect(screen.getByRole('button', { name: /Battery Cell Mk I/ })).toHaveTextContent(
      'No effect here',
    );
  });

  it('cannot add a module to a full loadout', () => {
    setup();
    expect(screen.getByRole('button', { name: /Shock Absorbers/ })).toBeDisabled();
  });

  it('explains modules to someone with none', () => {
    setup({ isEmpty: true, used: 0, slots: 3, modules: [] });
    expect(screen.getByText(/optional upgrades/)).toBeInTheDocument();
  });
});

describe('T-UI: level selector additions', () => {
  const card = {
    levelId: 1,
    icon: '🌿',
    designation: 'XR-12d',
    name: 'Verdania',
    distanceLy: 4.2,
    gravity: 0.5,
    locked: false,
    stars: 0,
    bestScore: null,
    bestTime: null,
  };
  const render = (hint: 'item' | 'new-tool' | null, onStorage = vi.fn()) => {
    renderWithI18n(
      <LevelSelectScreen
        cards={[{ ...card, hint }]}
        language="en"
        onPlay={vi.fn()}
        onInfo={vi.fn()}
        onSettings={vi.fn()}
        onStorage={onStorage}
        onLanguageChange={vi.fn()}
      />,
    );
    return onStorage;
  };

  it('opens Storage', async () => {
    const onStorage = render(null);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Storage' }));
    expect(onStorage).toHaveBeenCalledOnce();
  });

  it('marks a level with an unclaimed item, without saying which', () => {
    render('item');
    expect(screen.getByText('Something is still out there')).toBeInTheDocument();
  });

  it('says when a new tool can reach something', () => {
    render('new-tool');
    expect(screen.getByText('A new tool can reach something here')).toBeInTheDocument();
  });

  it('shows no marker with no hint', () => {
    render(null);
    expect(screen.queryByText(/out there|new tool/)).not.toBeInTheDocument();
  });
});

describe('T-UI: dossier found counts', () => {
  it('shows minerals and items found', () => {
    renderWithI18n(
      <PlanetDossier
        onClose={vi.fn()}
        view={{
          slug: 'verdania',
          icon: '🌿',
          designation: 'XR-12d',
          name: 'Verdania',
          distanceLy: 4.2,
          massEarths: 0.4,
          gravity: 0.5,
          locked: false,
          results: {
            completions: 2,
            stars: 0,
            bestScore: null,
            bestTime: null,
            mineralsFound: 4,
            itemsFound: 1,
            itemsTotal: 2,
          },
        }}
      />,
    );
    expect(screen.getByText('Minerals found').nextElementSibling).toHaveTextContent('4');
    expect(screen.getByText('Items found').nextElementSibling).toHaveTextContent('1 / 2');
  });
});
