import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { ResultScreen } from '../ResultScreen';
import type { ResultView } from '../view-types';

const failed: ResultView = { kind: 'failed', cause: 'crash', mineralsLost: 1, itemsLost: 0 };
const aborted: ResultView = { kind: 'aborted', collected: 1, required: 2, itemsLost: 0 };

describe('T-CHK: the result screen with a checkpoint', () => {
  it('makes Retry from the atmosphere the primary on a failure', () => {
    renderWithI18n(
      <ResultScreen view={failed} onRestart={vi.fn()} onExit={vi.fn()} onRetry={vi.fn()} />,
    );
    const retry = screen.getByRole('button', { name: 'Retry from the atmosphere' });
    expect(retry).toHaveFocus();
    expect(retry).toHaveClass('button--primary');
    const restart = screen.getByRole('button', { name: 'Restart' });
    expect(restart).not.toHaveClass('button--primary');
    expect(screen.getByRole('button', { name: 'Back to missions' })).toBeInTheDocument();
  });

  it('calls onRetry, and Restart still calls onRestart', () => {
    const onRetry = vi.fn();
    const onRestart = vi.fn();
    renderWithI18n(
      <ResultScreen view={failed} onRestart={onRestart} onExit={vi.fn()} onRetry={onRetry} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry from the atmosphere' }));
    expect(onRetry).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it('offers no retry without a checkpoint', () => {
    renderWithI18n(<ResultScreen view={failed} onRestart={vi.fn()} onExit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Retry from the atmosphere' })).toBeNull();
  });

  it('offers no retry on an early escape', () => {
    renderWithI18n(
      <ResultScreen view={aborted} onRestart={vi.fn()} onExit={vi.fn()} onRetry={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { name: 'Retry from the atmosphere' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Restart' })).toHaveFocus();
  });
});
