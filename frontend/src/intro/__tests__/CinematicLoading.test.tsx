import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { CinematicLoading } from '../CinematicLoading';

describe('T-CINEMA: the loading bar of a cinematic (D-68)', () => {
  it('shows its phrase and fills with the progress', () => {
    renderWithI18n(<CinematicLoading phrase="thrusters" progress={0.5} />);
    expect(screen.getByText('Firing the thrusters…')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Loading the cinematic' });
    expect(bar).toHaveAttribute('value', '50');
    expect(bar).toHaveAttribute('max', '100');
  });

  it('speaks Spanish', () => {
    renderWithI18n(<CinematicLoading phrase="route" progress={0} />, 'es');
    expect(screen.getByText('Analizando la ruta…')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Cargando la cinemática' })).toHaveAttribute(
      'value',
      '0',
    );
  });

  it('is announced politely', () => {
    renderWithI18n(<CinematicLoading phrase="storage" progress={1} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading the storage bay…');
  });
});
