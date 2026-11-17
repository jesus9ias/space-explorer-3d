import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import type { CreditEntry } from '../../content/credits';
import { FinalOverlay } from '../FinalOverlay';
import type { FinalView } from '../final-view';

const ENTRIES: CreditEntry[] = [
  { label: 'createdBy', value: 'A. Author' },
  { label: 'madeWith', value: 'TypeScript · React' },
];

const view = (phase: FinalView['phase'], step = 0): FinalView => ({
  phase,
  step,
  exiting: false,
});

function setup(shown: FinalView, line: number | null, elapsedMs = 100000) {
  const onSkip = vi.fn();
  renderWithI18n(
    <FinalOverlay
      view={shown}
      line={line}
      elapsedMs={elapsedMs}
      backdrop={<div data-testid="backdrop" />}
      credits={ENTRIES}
      onSkip={onSkip}
    />,
  );
  return { onSkip, user: userEvent.setup() };
}

describe('T-CINEMA: FinalOverlay', () => {
  it('shows a line of Central Command in the box of the transmission', () => {
    setup(view('story', 0), 1);
    expect(screen.getByTestId('final-line')).toHaveTextContent('the Warlord has fallen');
    expect(screen.getByText('Incoming transmission · Central Command')).toBeInTheDocument();
    expect(screen.getByRole('log')).toContainElement(screen.getByTestId('final-line'));
  });

  it('types the line out, while assistive technology gets it whole', () => {
    setup(view('story', 0), 1, 0);
    expect(screen.getByTestId('final-line')).toHaveTextContent('Explorer, this is Central Command');
    expect(screen.getByTestId('final-typed').textContent).toBe('');
  });

  it('shows no box on a shot without a line', () => {
    setup(view('story', 5), null);
    expect(screen.queryByTestId('final-line')).toBeNull();
    expect(screen.getByTestId('backdrop')).toBeInTheDocument();
  });

  it('rolls the credits over the picture, not over black', () => {
    setup(view('credits'), null);
    expect(screen.getByTestId('credits')).toHaveTextContent('A. Author');
    expect(screen.getByTestId('backdrop')).toBeInTheDocument();
    expect(screen.queryByTestId('outro-black')).toBeNull();
  });

  it('ends on the title card', () => {
    setup(view('card'), null);
    expect(screen.getByTestId('final-card')).toHaveTextContent('The End');
  });

  it('can be skipped from the start, with the button or Escape', async () => {
    const { onSkip, user } = setup(view('story', 0), 1);
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    await user.keyboard('{Escape}');
    expect(onSkip).toHaveBeenCalledTimes(2);
  });
});
