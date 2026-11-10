import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { ControlsHelp } from '../ControlsHelp';

describe('T-UI: ControlsHelp lists the fire key (spec 5.7)', () => {
  it('shows F for firing at the aliens', () => {
    renderWithI18n(<ControlsHelp onClose={vi.fn()} />);
    const key = screen.getByText('F');
    expect(key.tagName).toBe('KBD');
    expect(screen.getByText(/fire/i)).toBeInTheDocument();
  });
});
