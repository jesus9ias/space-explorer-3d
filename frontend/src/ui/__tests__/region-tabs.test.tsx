import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { LevelSelectScreen } from '../LevelSelectScreen';
import type { CampaignView, LevelCardView, RegionTabView } from '../view-types';

const card: LevelCardView = {
  levelId: 13,
  icon: '🌑',
  designation: 'XG-01a',
  name: 'Umbra',
  distanceLy: 104.5,
  gravity: 1.3,
  locked: false,
  stars: 0,
  bestScore: null,
  bestTime: null,
};

const campaign = (game?: CampaignView['game']): CampaignView => ({
  done: 1,
  total: 12,
  stars: 2,
  maxStars: 36,
  nextLevelId: 14,
  route: [{ levelId: 13, name: 'Umbra', state: 'done' }],
  ...(game && { game }),
});

const TABS: RegionTabView[] = [
  { region: 1, selected: false },
  { region: 2, selected: true },
];

function renderSelect(regions?: RegionTabView[], game?: CampaignView['game']) {
  const onRegionChange = vi.fn();
  renderWithI18n(
    <LevelSelectScreen
      cards={[card]}
      campaign={campaign(game)}
      language="en"
      onPlay={vi.fn()}
      onInfo={vi.fn()}
      onSettings={vi.fn()}
      onLanguageChange={vi.fn()}
      {...(regions && { regions, onRegionChange })}
    />,
  );
  return { onRegionChange };
}

describe('T-UI: region tabs (spec 18.2)', () => {
  it('shows no tabs without regions', () => {
    renderSelect();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('shows both regions, with the selected one marked', () => {
    renderSelect(TABS);
    expect(screen.getByRole('tablist')).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Region I · Known space',
      'Region II · Xaugork frontier',
    ]);
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });

  it('changes region on a click', async () => {
    const { onRegionChange } = renderSelect(TABS);
    await userEvent.click(screen.getByRole('tab', { name: /Known space/ }));
    expect(onRegionChange).toHaveBeenCalledWith(1);
  });

  it('changes region with the arrow keys', async () => {
    const { onRegionChange } = renderSelect(TABS);
    screen.getByRole('tab', { name: /Xaugork frontier/ }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(onRegionChange).toHaveBeenCalledWith(1);
  });

  it('keeps only the selected tab in the tab order', () => {
    renderSelect(TABS);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.getAttribute('tabindex'))).toEqual(['-1', '0']);
  });

  it('says that the Warlord still stands, or that the game is complete', () => {
    renderSelect(TABS, 'warlord');
    expect(screen.getByText('The Warlord still stands')).toBeTruthy();
  });

  it('says that the game is complete', () => {
    renderSelect(TABS, 'complete');
    expect(screen.getByText('Game complete')).toBeTruthy();
  });
});
