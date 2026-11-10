import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { transmissionFor } from '../../content/transmissions';
import { TransmissionOverlay } from '../TransmissionOverlay';

const [threat, command] = transmissionFor(13)!;
const WHOLE = 1e9;

describe('the transmission overlay (spec 18.5)', () => {
  it('shows the Empire in a hostile style, with no Skip the first time', () => {
    renderWithI18n(
      <TransmissionOverlay
        line={threat!}
        elapsedMs={WHOLE}
        skippable={false}
        onContinue={vi.fn()}
        onSkip={vi.fn()}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Transmission · Xaugork Empire' });
    expect(dialog).toHaveTextContent(/Human vessel\. This region belongs/);
    expect(dialog.querySelector('.transmission--hostile')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  });

  it('shows Central Command in the usual style', () => {
    renderWithI18n(
      <TransmissionOverlay
        line={command!}
        elapsedMs={WHOLE}
        skippable={false}
        onContinue={vi.fn()}
        onSkip={vi.fn()}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Transmission · Central Command' });
    expect(dialog.querySelector('.transmission--hostile')).toBeNull();
  });

  it('types the line out', () => {
    renderWithI18n(
      <TransmissionOverlay
        line={threat!}
        elapsedMs={0}
        skippable={false}
        onContinue={vi.fn()}
        onSkip={vi.fn()}
      />,
    );
    expect(screen.getByTestId('transmission-typed')).toHaveTextContent(/^$/);
  });

  it('continues and skips through its callbacks', () => {
    const onContinue = vi.fn();
    const onSkip = vi.fn();
    renderWithI18n(
      <TransmissionOverlay
        line={threat!}
        elapsedMs={WHOLE}
        skippable
        onContinue={onContinue}
        onSkip={onSkip}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onContinue).toHaveBeenCalledOnce();
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('reads in Spanish', () => {
    renderWithI18n(
      <TransmissionOverlay
        line={threat!}
        elapsedMs={WHOLE}
        skippable
        onContinue={vi.fn()}
        onSkip={vi.fn()}
      />,
      'es',
    );
    expect(screen.getByRole('dialog', { name: 'Transmisión · Imperio Xaugork' })).toHaveTextContent(
      /Nave humana/,
    );
  });
});
