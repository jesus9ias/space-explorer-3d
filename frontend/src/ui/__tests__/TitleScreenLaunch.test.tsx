import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { TitleScreen } from '../TitleScreen';

describe('T-UI: TitleScreen launch', () => {
  it('calls back from the Launch button', async () => {
    const onLaunch = vi.fn();
    renderWithI18n(<TitleScreen language="en" onLanguageChange={vi.fn()} onLaunch={onLaunch} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Launch' }));
    expect(onLaunch).toHaveBeenCalledOnce();
  });

  it('has no button when nothing can launch', () => {
    renderWithI18n(<TitleScreen language="en" onLanguageChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Launch' })).not.toBeInTheDocument();
  });
});
