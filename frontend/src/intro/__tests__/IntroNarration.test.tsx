import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { IntroOverlay } from '../IntroOverlay';
import type { IntroView } from '../intro-view';

const start: IntroView = { started: false, paragraph: 0, exiting: false, muted: false };

function setup(view: IntroView) {
  const callbacks = { onBegin: vi.fn(), onSkip: vi.fn(), onToggleMute: vi.fn() };
  return renderWithI18n(<IntroOverlay view={view} {...callbacks} />);
}

describe('T-CINEMA: Central Command narrates the intro (D-49)', () => {
  it('shows each paragraph in the box of the transmission, under its sender', () => {
    setup({ ...start, started: true, paragraph: 2 });
    const box = screen.getByTestId('intro-paragraph').closest('.transmission');
    expect(box).not.toBeNull();
    expect(within(box as HTMLElement).getByText(/Central Command/)).toBeInTheDocument();
  });

  it('has no box on the start screen', () => {
    setup(start);
    expect(screen.queryByText(/Central Command/)).not.toBeInTheDocument();
  });
});
