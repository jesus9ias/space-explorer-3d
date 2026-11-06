import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { BriefingScreen } from '../BriefingScreen';
import { CongratulationsScreen } from '../CongratulationsScreen';
import { LevelSelectScreen } from '../LevelSelectScreen';
import { Notices } from '../Notices';
import { PlanetDossier } from '../PlanetDossier';
import { ResultScreen } from '../ResultScreen';
import { SettingsScreen } from '../SettingsScreen';
import type { BriefingView, DossierView, LevelCardView } from '../view-types';

const open: LevelCardView = {
  levelId: 1,
  icon: '🌿',
  designation: 'XR-12d',
  name: 'Verdania',
  distanceLy: 4.2,
  gravity: 0.5,
  locked: false,
  stars: 2,
  bestScore: 2450,
  bestTime: 150,
};
const locked: LevelCardView = {
  ...open,
  levelId: 2,
  name: 'Ferrum',
  designation: 'HX-88b',
  locked: true,
  stars: 0,
  bestScore: null,
  bestTime: null,
};

function renderSelect() {
  const callbacks = {
    onPlay: vi.fn(),
    onInfo: vi.fn(),
    onSettings: vi.fn(),
    onLanguageChange: vi.fn(),
  };
  renderWithI18n(<LevelSelectScreen cards={[open, locked]} language="en" {...callbacks} />);
  return callbacks;
}

describe('T-UI: LevelSelectScreen', () => {
  const card = (name: string) => screen.getByRole('article', { name });

  it('shows the title and a card per level', () => {
    renderSelect();
    expect(screen.getByRole('heading', { name: 'Space Explorer 3D' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('shows the identity of a planet', () => {
    renderSelect();
    const verdania = within(card('Verdania'));
    expect(verdania.getByText('XR-12d')).toBeInTheDocument();
    expect(verdania.getByText('4.2 light years')).toBeInTheDocument();
    expect(verdania.getByText('Gravity 0.5x')).toBeInTheDocument();
  });

  it('shows best results and stars, with the stars in words too', () => {
    renderSelect();
    const verdania = within(card('Verdania'));
    expect(verdania.getByText('Best score: 2450')).toBeInTheDocument();
    expect(verdania.getByText('Best time: 150 s')).toBeInTheDocument();
    expect(verdania.getByLabelText('2 of 3 stars')).toHaveTextContent('★★☆');
  });

  it('plays and opens the info of an unlocked level', async () => {
    const callbacks = renderSelect();
    const user = userEvent.setup();
    const verdania = within(card('Verdania'));
    await user.click(verdania.getByRole('button', { name: 'Play' }));
    await user.click(verdania.getByRole('button', { name: 'Info' }));
    expect(callbacks.onPlay).toHaveBeenCalledWith(1);
    expect(callbacks.onInfo).toHaveBeenCalledWith(1);
  });

  it('gives a locked level a lock and info, but no play button', async () => {
    const callbacks = renderSelect();
    const ferrum = within(card('Ferrum'));
    expect(ferrum.getByText('Locked')).toBeInTheDocument();
    expect(ferrum.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
    await userEvent.setup().click(ferrum.getByRole('button', { name: 'Info' }));
    expect(callbacks.onInfo).toHaveBeenCalledWith(2);
  });

  it('opens settings and changes the language', async () => {
    const callbacks = renderSelect();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('button', { name: 'Español' }));
    expect(callbacks.onSettings).toHaveBeenCalledOnce();
    expect(callbacks.onLanguageChange).toHaveBeenCalledWith('es');
  });
});

describe('T-UI: PlanetDossier', () => {
  const view: DossierView = {
    slug: 'caldera',
    icon: '🌋',
    designation: 'ZT-61k',
    name: 'Caldera',
    distanceLy: 27.4,
    massEarths: 1.2,
    gravity: 1.1,
    locked: true,
    results: null,
  };

  it('shows the data and three lore paragraphs', () => {
    renderWithI18n(<PlanetDossier view={view} onClose={vi.fn()} />);
    const dialog = within(screen.getByRole('dialog', { name: 'Caldera' }));
    expect(dialog.getByText('ZT-61k')).toBeInTheDocument();
    expect(dialog.getByText('27.4 light years')).toBeInTheDocument();
    expect(dialog.getByText('1.2x Earth masses')).toBeInTheDocument();
    expect(dialog.getByText('1.1x')).toBeInTheDocument();
    expect(dialog.getAllByTestId('lore')).toHaveLength(3);
    expect(dialog.getAllByTestId('lore')[0]).toHaveTextContent(/supervolcano/);
  });

  it('shows results only when there are some', () => {
    const results = { completions: 2, stars: 3, bestScore: 2450, bestTime: 150 };
    renderWithI18n(<PlanetDossier view={{ ...view, locked: false, results }} onClose={vi.fn()} />);
    expect(screen.getByText('Best score')).toBeInTheDocument();
    expect(screen.getByText('2450')).toBeInTheDocument();
    expect(screen.getByText('Completed 2 times')).toBeInTheDocument();
  });

  it('closes with the button and with Escape', async () => {
    const onClose = vi.fn();
    renderWithI18n(<PlanetDossier view={view} onClose={onClose} />);
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('T-UI: BriefingScreen', () => {
  const view: BriefingView = {
    levelId: 3,
    name: 'Glacius',
    minerals: { surface: 3, underwater: 1, buried: 1 },
    fuel: 130,
    battery: 100,
    laser: 6,
    hp: 3,
  };

  it('shows the planet, the required minerals and the resources', () => {
    renderWithI18n(<BriefingScreen view={view} onLaunch={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Glacius' })).toBeInTheDocument();
    expect(screen.getByText('3 on the surface')).toBeInTheDocument();
    expect(screen.getByText('1 underwater')).toBeInTheDocument();
    expect(screen.getByText('1 buried')).toBeInTheDocument();
    expect(screen.getByText('Fuel: 130')).toBeInTheDocument();
    expect(screen.getByText('Battery: 100')).toBeInTheDocument();
    expect(screen.getByText('Laser: 6 s')).toBeInTheDocument();
    expect(screen.getByText('HP: 3')).toBeInTheDocument();
  });

  it('leaves out minerals and tools the level does not have', () => {
    const simple = {
      ...view,
      minerals: { surface: 2, underwater: 0, buried: 0 },
      battery: null,
      laser: null,
    };
    renderWithI18n(<BriefingScreen view={simple} onLaunch={vi.fn()} onBack={vi.fn()} />);
    expect(screen.queryByText(/underwater/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Battery/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Laser/)).not.toBeInTheDocument();
  });

  it('launches and goes back, with focus on Launch', async () => {
    const onLaunch = vi.fn();
    const onBack = vi.fn();
    renderWithI18n(<BriefingScreen view={view} onLaunch={onLaunch} onBack={onBack} />);
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: 'Launch' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Launch' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(onLaunch).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe('T-UI: SettingsScreen', () => {
  function setup() {
    const callbacks = {
      onLanguageChange: vi.fn(),
      onThemeChange: vi.fn(),
      onReset: vi.fn(),
      onClose: vi.fn(),
    };
    renderWithI18n(<SettingsScreen language="en" theme="dark" {...callbacks} />);
    return callbacks;
  }

  it('changes language and theme', async () => {
    const callbacks = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Español' }));
    await user.click(screen.getByRole('button', { name: 'Light' }));
    expect(callbacks.onLanguageChange).toHaveBeenCalledWith('es');
    expect(callbacks.onThemeChange).toHaveBeenCalledWith('light');
  });

  it('marks the current theme', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('asks before resetting progress', async () => {
    const callbacks = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Reset progress' }));
    expect(callbacks.onReset).not.toHaveBeenCalled();
    expect(screen.getByText(/can't be undone/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yes, erase everything' }));
    expect(callbacks.onReset).toHaveBeenCalledOnce();
  });

  it('can cancel the reset', async () => {
    const callbacks = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Reset progress' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(callbacks.onReset).not.toHaveBeenCalled();
    expect(screen.queryByText(/can't be undone/)).not.toBeInTheDocument();
  });

  it('closes with the button and with Escape', async () => {
    const callbacks = setup();
    const user = userEvent.setup();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(callbacks.onClose).toHaveBeenCalledTimes(2);
  });
});

describe('T-UI: CongratulationsScreen', () => {
  it('congratulates the player and continues', async () => {
    const onContinue = vi.fn();
    renderWithI18n(<CongratulationsScreen onContinue={onContinue} />);
    expect(screen.getByRole('heading', { name: 'Congratulations!' })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Back to missions' }));
    expect(onContinue).toHaveBeenCalledOnce();
  });
});

describe('T-UI: Notices', () => {
  it('shows nothing when all is well', () => {
    renderWithI18n(<Notices storageAvailable saveWarnings={[]} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says when progress will not be saved', () => {
    renderWithI18n(<Notices storageAvailable={false} saveWarnings={[]} />);
    expect(screen.getByRole('status')).toHaveTextContent(/will not be saved/);
  });

  it('says when saved data was reset', () => {
    renderWithI18n(<Notices storageAvailable saveWarnings={['storage']} />);
    expect(screen.getByRole('status')).toHaveTextContent(/reset/);
  });
});

describe('T-UI: ResultScreen next planet', () => {
  const complete = {
    kind: 'complete',
    collected: 3,
    required: 3,
    seconds: 150,
    hp: 2,
    fuelPercent: 40,
    itemsLost: 0,
  } as const;

  it('offers the next planet first, when there is one', async () => {
    const onNext = vi.fn();
    renderWithI18n(
      <ResultScreen view={complete} onRestart={vi.fn()} onExit={vi.fn()} onNext={onNext} />,
    );
    const next = screen.getByRole('button', { name: 'Next planet' });
    expect(next).toHaveFocus();
    await userEvent.setup().click(next);
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('has no next planet on the last one', () => {
    renderWithI18n(<ResultScreen view={complete} onRestart={vi.fn()} onExit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Next planet' })).not.toBeInTheDocument();
  });

  it('offers no next planet on a failure', () => {
    renderWithI18n(
      <ResultScreen
        view={{ kind: 'failed', cause: 'crash', mineralsLost: 0, itemsLost: 0 }}
        onRestart={vi.fn()}
        onExit={vi.fn()}
        onNext={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Next planet' })).not.toBeInTheDocument();
  });
});
