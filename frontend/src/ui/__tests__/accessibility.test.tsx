import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { IntroOverlay } from '../../intro/IntroOverlay';
import { PauseMenu } from '../PauseMenu';
import { ResultScreen } from '../ResultScreen';
import { ScreenEffects } from '../ScreenEffects';
import { SettingsScreen } from '../SettingsScreen';
import { TouchControls } from '../TouchControls';

const settingsBase = {
  language: 'en',
  theme: 'dark',
  onLanguageChange: vi.fn(),
  onThemeChange: vi.fn(),
  onReset: vi.fn(),
  onClose: vi.fn(),
} as const;

describe('T-A11Y: reduced flash', () => {
  it('is a checkbox in Settings', async () => {
    const onReducedFlashChange = vi.fn();
    renderWithI18n(
      <SettingsScreen
        {...settingsBase}
        reducedFlash={false}
        onReducedFlashChange={onReducedFlashChange}
      />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Reduced flash' }));
    expect(onReducedFlashChange).toHaveBeenCalledWith(true);
  });

  it('softens the damage flash and the entry fade', () => {
    const { container, rerender } = renderWithI18n(
      <ScreenEffects underwater={false} entryFading damageCount={1} />,
    );
    expect(container.querySelector('.damage-flash--soft')).toBeNull();
    expect(container.querySelector('.entry-fade--soft')).toBeNull();
    rerender(<ScreenEffects underwater={false} entryFading damageCount={1} reducedFlash />);
    expect(container.querySelector('.damage-flash--soft')).not.toBeNull();
    expect(container.querySelector('.entry-fade--soft')).not.toBeNull();
  });
});

describe('T-A11Y: Escape in the screens that had none', () => {
  it('goes back from the result screen', () => {
    const onExit = vi.fn();
    renderWithI18n(
      <ResultScreen
        view={{ kind: 'failed', cause: 'crash', mineralsLost: 0, itemsLost: 0 }}
        onRestart={vi.fn()}
        onExit={onExit}
      />,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onExit).toHaveBeenCalled();
  });

  it('skips the intro', () => {
    const onSkip = vi.fn();
    renderWithI18n(
      <IntroOverlay
        view={{ started: true, paragraph: 0, exiting: false, muted: false }}
        onBegin={vi.fn()}
        onSkip={onSkip}
        onToggleMute={vi.fn()}
      />,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onSkip).toHaveBeenCalled();
  });
});

describe('T-A11Y: pause menu on touch', () => {
  it('leaves out the list of keys when there is no help to offer', () => {
    renderWithI18n(<PauseMenu onContinue={vi.fn()} onRestart={vi.fn()} onExit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Controls' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });
});

describe('T-INP: TouchControls', () => {
  const handlers = () => ({ onHold: vi.fn(), onRelease: vi.fn(), onPause: vi.fn() });

  it('holds on press and releases on lift, on cancel and on a lost capture', () => {
    const on = handlers();
    renderWithI18n(<TouchControls showBoost={false} showLaser showRadar {...on} />);
    const thrust = screen.getByRole('button', { name: 'Thrust' });

    fireEvent.pointerDown(thrust);
    expect(on.onHold).toHaveBeenCalledWith('thrust');
    fireEvent.pointerUp(thrust);
    expect(on.onRelease).toHaveBeenCalledWith('thrust');

    on.onRelease.mockClear();
    fireEvent.pointerDown(thrust);
    fireEvent.pointerCancel(thrust);
    expect(on.onRelease).toHaveBeenCalledWith('thrust');

    on.onRelease.mockClear();
    fireEvent.pointerDown(thrust);
    fireEvent.lostPointerCapture(thrust);
    expect(on.onRelease).toHaveBeenCalledWith('thrust');
  });

  it('shows only the buttons this moment of the mission can use', () => {
    const on = handlers();
    renderWithI18n(<TouchControls showBoost showLaser={false} showRadar={false} {...on} />);
    expect(screen.getByRole('button', { name: 'Boost' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Laser' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Radar' })).toBeNull();
  });

  it('pauses, and its buttons make no menu click', () => {
    const on = handlers();
    renderWithI18n(<TouchControls showBoost={false} showLaser={false} showRadar={false} {...on} />);
    const pause = screen.getByRole('button', { name: 'Pause' });
    fireEvent.click(pause);
    expect(on.onPause).toHaveBeenCalled();
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAttribute('data-silent', 'true');
    }
  });
});

// WCAG AA for normal text.
const AA = 4.5;

type Rgb = [number, number, number];

const fromHex = (hex: string): Rgb => {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

function luminance([r, g, b]: Rgb): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const over = (top: Rgb, alpha: number, below: Rgb): Rgb =>
  top.map((value, i) => value * alpha + below[i]! * (1 - alpha)) as Rgb;

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8');

function tokens(selector: string): Record<string, Rgb> {
  const start = css.indexOf(selector);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/g)].map((match) => [
      match[1]!,
      fromHex(match[2]!),
    ]),
  );
}

/** What a rule sets, read from the real stylesheet so that the test follows it. */
function ruleValue(selector: string, property: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf('}', start));
  const value = new RegExp(`(?:^|\\s)${property}:\\s*([^;]+);`).exec(body)?.[1];
  expect(value, `${selector} ${property}`).toBeDefined();
  return value!;
}

const blackAlpha = (selector: string) =>
  Number(/\/\s*(\d+)%/.exec(ruleValue(selector, 'background'))![1]) / 100;

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

describe('T-A11Y: text contrast', () => {
  describe.each([
    ['light', ':root {'],
    ['dark', "[data-theme='dark'] {"],
  ])('%s theme', (_name, selector) => {
    const c = tokens(selector);

    it.each([
      ['text', 'bg'],
      ['text', 'surface'],
      ['muted', 'bg'],
      ['muted', 'surface'],
      ['accent', 'surface'],
      ['accent', 'bg'],
      ['accent-text', 'accent'],
    ])('%s on %s meets AA', (text, background) => {
      expect(contrast(c[text]!, c[background]!)).toBeGreaterThanOrEqual(AA);
    });

    it('keeps the text of a locked level readable through its opacity', () => {
      const alpha = Number(ruleValue(".level-card[data-locked='true']", 'opacity'));
      const seen = over(c.muted!, alpha, c.surface!);
      expect(contrast(seen, c.surface!)).toBeGreaterThanOrEqual(AA);
    });
  });

  // The HUD lies over the world, and the world can be as bright as snow.
  it.each([
    ['.hud-panel', '#ffffff'],
    ['.hud-panel', ruleValue('.hud-safe', 'color')],
    ['.hud-panel', ruleValue('.hud-unsafe', 'color')],
    ['.hud-prompt', '#ffffff'],
  ])('%s with %s meets AA over a white world', (panel, color) => {
    const behind = over(BLACK, blackAlpha(panel), WHITE);
    expect(contrast(fromHex(color), behind)).toBeGreaterThanOrEqual(AA);
  });
});
