import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { SettingsScreen } from '../SettingsScreen';

const base = {
  language: 'en',
  theme: 'dark',
  onLanguageChange: vi.fn(),
  onThemeChange: vi.fn(),
  onReset: vi.fn(),
  onClose: vi.fn(),
} as const;

describe('T-UI: SettingsScreen, sound and graphics', () => {
  it('shows separate volumes as percentages and reports them as fractions', () => {
    const onMusicVolumeChange = vi.fn();
    const onSfxVolumeChange = vi.fn();
    renderWithI18n(
      <SettingsScreen
        {...base}
        musicVolume={0.5}
        sfxVolume={0.8}
        onMusicVolumeChange={onMusicVolumeChange}
        onSfxVolumeChange={onSfxVolumeChange}
      />,
    );
    const music = screen.getByRole('slider', { name: 'Music' });
    const effects = screen.getByRole('slider', { name: 'Effects' });
    expect(music).toHaveValue('50');
    expect(effects).toHaveValue('80');

    fireEvent.change(music, { target: { value: '25' } });
    expect(onMusicVolumeChange).toHaveBeenCalledWith(0.25);
    fireEvent.change(effects, { target: { value: '0' } });
    expect(onSfxVolumeChange).toHaveBeenCalledWith(0);
  });

  it('offers the three graphics levels and marks the current one', async () => {
    const onQualityChange = vi.fn();
    renderWithI18n(<SettingsScreen {...base} quality="medium" onQualityChange={onQualityChange} />);
    expect(screen.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'High' }));
    expect(onQualityChange).toHaveBeenCalledWith('high');
  });
});
