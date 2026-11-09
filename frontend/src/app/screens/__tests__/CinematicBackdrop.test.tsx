import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CinematicBackdrop } from '../cinematic';

describe('T-CINEMA: what shows behind the story (D-49)', () => {
  it('covers the drawn scene while the 3D code loads, with no shot yet', () => {
    const { container } = render(
      <CinematicBackdrop cinematic={{ player: null, pending: true }} shot="intro-title" />,
    );
    expect(container.querySelector('.cinematic')).not.toBeNull();
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument();
  });

  it('leaves the drawn scene alone when there is no 3D to wait for', () => {
    const { container } = render(
      <CinematicBackdrop cinematic={{ player: null, pending: false }} shot="intro-title" />,
    );
    expect(container.querySelector('.cinematic')).toBeNull();
  });
});
