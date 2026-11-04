import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from '../../app/i18n';
import { TitleScreen } from '../TitleScreen';

function renderTitle(language: 'en' | 'es', onLanguageChange = vi.fn()) {
  render(
    <I18nextProvider i18n={createI18n(language)}>
      <TitleScreen language={language} onLanguageChange={onLanguageChange} />
    </I18nextProvider>,
  );
  return onLanguageChange;
}

describe('T-UI: TitleScreen', () => {
  it('shows the title in English', () => {
    renderTitle('en');
    expect(screen.getByRole('heading', { name: 'Space Explorer 3D' })).toBeInTheDocument();
  });

  it('shows the title in Spanish', () => {
    renderTitle('es');
    expect(screen.getByRole('heading', { name: 'Explorador Espacial 3D' })).toBeInTheDocument();
  });

  it('marks the current language', () => {
    renderTitle('es');
    expect(screen.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('calls back with the chosen language', async () => {
    const onLanguageChange = renderTitle('en');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Español' }));
    expect(onLanguageChange).toHaveBeenCalledWith('es');
  });
});
