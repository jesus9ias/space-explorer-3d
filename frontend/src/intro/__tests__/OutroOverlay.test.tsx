import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { OutroOverlay } from '../OutroOverlay';
import type { OutroView } from '../outro-view';
import { typedText } from '../timeline';

const message: OutroView = { phase: 'message', line: 0, exiting: false };

function setup(view: OutroView, elapsedMs = 100000) {
  const onSkip = vi.fn();
  renderWithI18n(
    <OutroOverlay
      view={view}
      elapsedMs={elapsedMs}
      backdrop={<div data-testid="backdrop" />}
      onSkip={onSkip}
    />,
  );
  return { onSkip, user: userEvent.setup() };
}

describe('T-CINEMA: OutroOverlay', () => {
  it('shows the line of the transmission and who sends it', () => {
    setup({ ...message, line: 1 });
    expect(screen.getByTestId('outro-line')).toHaveTextContent('We have detected a wormhole');
    expect(screen.getByText(/Central Command/)).toBeInTheDocument();
  });

  it('gives assistive technology the whole line, while it types out', () => {
    setup(message, 0);
    expect(screen.getByTestId('outro-line')).toHaveTextContent('Wait…');
    expect(screen.getByTestId('outro-typed').textContent).toBe('');
    expect(screen.getByRole('log')).toContainElement(screen.getByTestId('outro-line'));
  });

  it.each([
    ['the approach', { phase: 'approach', line: 0, exiting: false }],
    ['the pause', { phase: 'pause', line: 0, exiting: false }],
    ['the entry', { phase: 'entry', line: 0, exiting: false }],
  ] as const)('has no message during %s', (_name, view) => {
    setup(view);
    expect(screen.queryByTestId('outro-line')).not.toBeInTheDocument();
  });

  it('draws what it is given', () => {
    setup(message);
    expect(screen.getByTestId('backdrop')).toBeInTheDocument();
  });

  it('skips with its button', async () => {
    const { onSkip, user } = setup(message);
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('marks the exit', () => {
    setup({ ...message, exiting: true });
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
  });
});

describe('T-CINEMA: typing out a line', () => {
  it('shows nothing at first and everything at the end', () => {
    expect(typedText('Hello', 0, 10)).toBe('');
    expect(typedText('Hello', 25, 10)).toBe('He');
    expect(typedText('Hello', 1000, 10)).toBe('Hello');
  });
});
