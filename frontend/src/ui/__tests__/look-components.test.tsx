import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { AchievementShield } from '../AchievementShield';
import { Icon } from '../Icon';
import { PlanetOrb } from '../PlanetOrb';
import { Stars } from '../Stars';

describe('T-UI: Stars', () => {
  it('draws one star each, filled or empty', () => {
    const { container } = renderWithI18n(<Stars count={2} />);
    expect(container.querySelectorAll('svg')).toHaveLength(3);
    expect(container.querySelectorAll('.star--filled')).toHaveLength(2);
    expect(container.querySelectorAll('.star--empty')).toHaveLength(1);
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeInTheDocument();
  });

  it('takes a size', () => {
    const { container } = renderWithI18n(<Stars count={3} size={46} />);
    expect(container.querySelector('svg')).toHaveAttribute('width', '46');
  });

  it('pops only when asked to', () => {
    const { container, rerender } = renderWithI18n(<Stars count={3} />);
    expect(container.querySelector('.stars--pop')).toBeNull();
    rerender(<Stars count={3} pop />);
    expect(container.querySelector('.stars--pop')).not.toBeNull();
  });
});

describe('T-UI: PlanetOrb', () => {
  const ids = (container: HTMLElement) =>
    [...container.querySelectorAll('[id]')].map((element) => element.id);

  it('is decoration, with no emoji', () => {
    const { container } = renderWithI18n(<PlanetOrb worldType="frozen" size={84} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '84');
    expect(container.textContent).toBe('');
  });

  it.each([
    'verdant',
    'volcanic',
    'frozen',
    'desert',
    'oceanic',
    'barren',
    'toxic',
    'crystalline',
    'storm',
    'metallic',
  ] as const)('draws %s', (worldType) => {
    const { container } = renderWithI18n(<PlanetOrb worldType={worldType} size={52} />);
    expect(container.querySelector(`[data-world="${worldType}"]`)).not.toBeNull();
  });

  it('draws a lock instead of the world when locked', () => {
    const { container } = renderWithI18n(<PlanetOrb worldType="frozen" locked size={84} />);
    expect(container.querySelector('[data-world]')).toBeNull();
    expect(container.querySelector('.planet-orb--locked')).not.toBeNull();
  });

  it('survives having no world', () => {
    const { container } = renderWithI18n(<PlanetOrb size={84} />);
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('gives each orb its own gradients, with ids a url() can read', () => {
    const { container } = renderWithI18n(
      <>
        <PlanetOrb worldType="frozen" size={52} />
        <PlanetOrb worldType="frozen" size={52} />
      </>,
    );
    const all = ids(container);
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(id).toMatch(/^[a-zA-Z0-9]+$/);
  });
});

describe('T-UI: AchievementShield', () => {
  it.each([
    ['first_steps', 'bronze', 1],
    ['feather', 'silver', 2],
    ['all_stars', 'gold', 3],
  ] as const)('%s, earned, is %s with %i chevrons', (id, tier, chevrons) => {
    const { container } = renderWithI18n(<AchievementShield id={id} state="earned" size={88} />);
    expect(container.querySelector(`[data-tier="${tier}"]`)).not.toBeNull();
    expect(container.querySelectorAll('.shield__chevron')).toHaveLength(chevrons);
    expect(container.querySelector('.shield__lock')).toBeNull();
  });

  it('shows a locked one with its glyph and a lock', () => {
    const { container } = renderWithI18n(
      <AchievementShield id="feather" state="locked" size={88} />,
    );
    expect(container.querySelector('.shield__glyph')).not.toBeNull();
    expect(container.querySelector('.shield__lock')).not.toBeNull();
    expect(container.querySelectorAll('.shield__chevron')).toHaveLength(0);
  });

  it('never shows the glyph of a hidden one', () => {
    const { container } = renderWithI18n(
      <AchievementShield id="hopper" state="hidden" size={88} />,
    );
    expect(container.querySelector('.shield__glyph')).toBeNull();
    expect(container.textContent).toBe('?');
  });

  it('is decoration, so that the list item alone names it', () => {
    const { container } = renderWithI18n(<AchievementShield id="boom" state="earned" size={34} />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg')).toHaveAttribute('width', '34');
  });

  it('has a glyph for every achievement', async () => {
    const { ACHIEVEMENTS } = await import('../../content/achievements');
    for (const { id } of ACHIEVEMENTS) {
      const { container, unmount } = renderWithI18n(
        <AchievementShield id={id} state="earned" size={34} />,
      );
      expect(container.querySelector('.shield__glyph path')?.getAttribute('d'), id).toBeTruthy();
      unmount();
    }
  });
});

describe('T-UI: Icon', () => {
  it('adds no text and nothing to read', () => {
    const { container } = renderWithI18n(<Icon name="play" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.textContent).toBe('');
  });

  it('has the icon of every module family', () => {
    for (const name of [
      'fuel',
      'battery',
      'laser',
      'radar',
      'hull',
      'shield',
      'flight',
      'chip',
    ] as const) {
      const { container, unmount } = renderWithI18n(<Icon name={name} />);
      expect(container.querySelector('path')?.getAttribute('d'), name).toBeTruthy();
      unmount();
    }
  });
});
