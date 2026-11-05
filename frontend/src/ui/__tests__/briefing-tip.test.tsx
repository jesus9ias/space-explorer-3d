import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { LEVELS } from '../../content/levels';
import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { BriefingScreen } from '../BriefingScreen';

const view = {
  levelId: 2,
  slug: 'ferrum',
  name: 'Ferrum',
  minerals: { surface: 3, underwater: 0, buried: 0 },
  fuel: 85,
  battery: null,
  laser: null,
  hp: 3,
};

describe('T-UI: the briefing tip', () => {
  it('shows the one-line tip of the level', () => {
    renderWithI18n(<BriefingScreen view={view} onLaunch={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText(/lava destroys the lander/)).toBeInTheDocument();
  });

  it('follows the language', () => {
    renderWithI18n(<BriefingScreen view={view} onLaunch={vi.fn()} onBack={vi.fn()} />, 'es');
    expect(screen.getByText(/lava destruye el módulo/)).toBeInTheDocument();
  });
});

describe('T-I18N: briefing tips', () => {
  it.each([
    ['en', en],
    ['es', es],
  ])('has one line for every level in %s', (_language, catalog) => {
    const tips = (catalog as unknown as { briefingTip: Record<string, string> }).briefingTip;
    for (const { slug } of LEVELS) {
      expect(tips[slug]?.length).toBeGreaterThan(20);
      expect(tips[slug]).not.toContain('\n');
    }
  });
});
