import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../../features/support/render-with-i18n';
import { CINEMATIC_LOADING_PHRASE_MS } from '../../../content/cinematics';
import { CinematicBackdrop } from '../cinematic';

describe('T-CINEMA: the loading bar behind the story (D-68)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the progress and the phrases of the cinematic while it loads', () => {
    renderWithI18n(
      <CinematicBackdrop
        cinematic={{ player: null, pending: true, loading: { kind: 'intro', progress: 0.5 } }}
        shot="intro-title"
      />,
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '50');
    expect(screen.getByText('Firing the thrusters…')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(CINEMATIC_LOADING_PHRASE_MS);
    });
    expect(screen.getByText('Plotting the route…')).toBeInTheDocument();
  });

  it('uses the phrases of an ending for an ending', () => {
    renderWithI18n(
      <CinematicBackdrop
        cinematic={{ player: null, pending: true, loading: { kind: 'final', progress: 0.25 } }}
        shot="final-rise"
        seamless
      />,
    );
    expect(screen.getByText('Plotting the way home…')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '25');
  });

  it('shows no bar when there is nothing to wait for', () => {
    renderWithI18n(
      <CinematicBackdrop
        cinematic={{ player: null, pending: false, loading: { kind: 'intro', progress: 1 } }}
        shot="intro-title"
      />,
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
});
