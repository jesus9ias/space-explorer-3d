// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../styles.css'), 'utf8');

const AA_TEXT = 4.5;
const AA_CONTROL = 3;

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

function block(selector: string): string {
  const start = css.indexOf(selector);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf('}', start));
}

function tokens(selector: string): Record<string, Rgb> {
  return Object.fromEntries(
    [...block(selector).matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/g)].map((match) => [
      match[1]!,
      fromHex(match[2]!),
    ]),
  );
}

/** The alpha of a token written as rgb(r g b / n%). */
function softAlpha(selector: string): { color: Rgb; alpha: number } {
  const match = /--color-accent-soft:\s*rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)/.exec(block(selector))!;
  return {
    color: [Number(match[1]), Number(match[2]), Number(match[3])],
    alpha: Number(match[4]) / 100,
  };
}

const LIGHT = '\n:root {';
const DARK = ".night,\n:root[data-theme='dark'] {";

describe('T-LOOK: tokens', () => {
  describe.each([
    ['light', LIGHT],
    ['dark', DARK],
  ])('%s theme', (_name, selector) => {
    const c = tokens(selector);
    const soft = softAlpha(selector);
    const surfaces = (): [string, Rgb][] => [
      ['bg', c.bg!],
      ['surface', c.surface!],
      ['surface-2', c['surface-2']!],
      ['surface-3', c['surface-3']!],
      ['soft on bg', over(soft.color, soft.alpha, c.bg!)],
      ['soft on surface', over(soft.color, soft.alpha, c.surface!)],
    ];

    it.each(['text', 'muted', 'accent', 'success', 'danger'])(
      '%s is AA on every surface',
      (name) => {
        for (const [surface, value] of surfaces()) {
          expect(contrast(c[name]!, value), `${name} on ${surface}`).toBeGreaterThanOrEqual(
            AA_TEXT,
          );
        }
      },
    );

    it.each(['border', 'star-stroke'])('%s reaches 3:1 on every surface', (name) => {
      for (const [surface, value] of surfaces()) {
        expect(contrast(c[name]!, value), `${name} on ${surface}`).toBeGreaterThanOrEqual(
          AA_CONTROL,
        );
      }
    });

    it('accent text is AA on the accent and on danger', () => {
      expect(contrast(c['accent-text']!, c.accent!)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(c['accent-text']!, c.danger!)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  });

  it('gives every dark token a light twin', () => {
    const names = (selector: string) =>
      [...block(selector).matchAll(/(--[a-z0-9-]+):/g)].map((match) => match[1]).sort();
    expect(names(DARK)).toEqual(names(LIGHT));
  });

  it('writes colors in lowercase, as the contrast tests read them', () => {
    expect(block(LIGHT) + block(DARK)).not.toMatch(/#[0-9a-f]*[A-F][0-9a-fA-F]*/);
  });
});

describe('T-LOOK: fonts', () => {
  const FONTS = [
    ['Inter', 'inter-latin.woff2'],
    ['Space Grotesk', 'space-grotesk-latin.woff2'],
    ['JetBrains Mono', 'jetbrains-mono-latin.woff2'],
  ] as const;
  const faces = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((match) => match[0]);
  const credits = readFileSync(resolve(__dirname, '../../../public/fonts/CREDITS.md'), 'utf8');

  it.each(FONTS)('%s is here, swaps in and is credited', (family, file) => {
    const face = faces.find((rule) => rule.includes(`'${family}'`));
    expect(face).toBeDefined();
    expect(face).toContain(`./fonts/${file}`);
    expect(face).toContain('font-display: swap');
    const path = resolve(__dirname, '../fonts', file);
    expect(existsSync(path)).toBe(true);
    // Under Vite's limit of 4 KB it would become a data: URI, which the CSP refuses.
    expect(statSync(path).size).toBeGreaterThan(4096);
    expect(credits).toContain(family);
  });

  it('includes the license', () => {
    expect(credits).toContain('SIL OPEN FONT LICENSE');
  });

  it('keeps the HUD and the touch controls in the system font', () => {
    expect(block('\n.hud {')).toContain('font-family: system-ui');
    expect(block('\n.touch-button {')).toContain('system-ui');
  });
});

describe('T-LOOK: what the spec forbids', () => {
  it('uses dvh and never vh', () => {
    expect(css).not.toMatch(/\b100vh\b/);
  });

  it('has no backdrop-filter and no fixed background', () => {
    expect(css).not.toContain('backdrop-filter');
    expect(css).not.toContain('background-attachment');
  });

  it('keeps the page still behind a dialog with CSS alone', () => {
    expect(css).toContain("body:has([aria-modal='true'])");
  });

  it('gives overlays over the mission no shadow', () => {
    expect(block('\n.modal__panel {')).not.toContain('box-shadow');
  });
});
