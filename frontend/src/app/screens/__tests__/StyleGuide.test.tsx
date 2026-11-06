import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACHIEVEMENTS } from '../../../content/achievements';
import { WORLD_ICONS } from '../../../content/worlds';
import { ICON_NAMES } from '../../../ui/Icon';
import { createI18n } from '../../i18n';
import { StyleGuide } from '../StyleGuide';

const UI = resolve(__dirname, '../../../ui');
const css = readFileSync(resolve(UI, 'styles.css'), 'utf8');

/** Spec 11.2: these keep their look, so the guide has nothing to show of them. */
const NOT_IN_THE_GUIDE = [
  'MissionHud',
  'TouchControls',
  'ScreenEffects',
  'NoWebGLMessage',
  'CongratulationsScreen',
];

function renderGuide() {
  return render(
    <I18nextProvider i18n={createI18n('en')}>
      <StyleGuide />
    </I18nextProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

describe('T-LOOK: the style guide is complete', () => {
  it('draws every component of ui that has a look to show', () => {
    const source = readFileSync(resolve(__dirname, '../StyleGuide.tsx'), 'utf8');
    const components = readdirSync(UI)
      .filter((file) => file.endsWith('.tsx'))
      .map((file) => file.replace('.tsx', ''))
      .filter((name) => !NOT_IN_THE_GUIDE.includes(name));
    for (const name of components) {
      expect(source, name).toContain(`<${name}`);
    }
  });

  it('shows every token of the stylesheet', () => {
    const start = css.indexOf('\n:root {');
    const block = css.slice(start, css.indexOf('}', start));
    const tokens = [...block.matchAll(/(--[a-z0-9-]+):/g)].map((match) => match[1]!);
    expect(tokens.length).toBeGreaterThan(0);
    const { container } = renderGuide();
    for (const token of tokens) {
      expect(container.querySelector(`[data-token="${token}"]`), token).not.toBeNull();
    }
  });

  it('shows every icon', () => {
    const { container } = renderGuide();
    for (const name of ICON_NAMES) {
      expect(container.querySelector(`[data-icon="${name}"] svg`), name).not.toBeNull();
    }
  });

  it('shows every world', () => {
    const { container } = renderGuide();
    for (const world of Object.keys(WORLD_ICONS)) {
      expect(container.querySelector(`[data-orbs] [data-world="${world}"]`), world).not.toBeNull();
    }
  });

  it('shows every achievement, and each state of a shield', () => {
    const { container } = renderGuide();
    for (const { id } of ACHIEVEMENTS) {
      expect(container.querySelector(`[data-shield="${id}"] .shield--earned`), id).not.toBeNull();
    }
    expect(container.querySelector('[data-shield-states] .shield--locked')).not.toBeNull();
    expect(container.querySelector('[data-shield-states] .shield--hidden')).not.toBeNull();
  });

  it.each([
    'button--primary',
    'button--large',
    'button--quiet',
    'button--danger',
    'button--danger-fill',
  ])('shows the %s button', (variant) => {
    const { container } = renderGuide();
    expect(container.querySelector(`.${variant}`)).not.toBeNull();
  });

  it('keeps the overlays in their night scope', () => {
    const { container } = renderGuide();
    expect(container.querySelectorAll('.modal.night').length).toBeGreaterThanOrEqual(5);
  });
});

describe('T-LOOK: the style guide changes nothing', () => {
  it('switches theme and language, and stores neither', async () => {
    renderGuide();
    await userEvent.click(screen.getByRole('button', { name: 'Guide theme: Light' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    await userEvent.click(screen.getByRole('button', { name: 'Guide language: Español' }));
    expect(screen.getAllByText('Misiones').length).toBeGreaterThan(0);
    expect(localStorage.length).toBe(0);
  });
});
