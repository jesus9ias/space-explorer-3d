import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createI18n } from '../../src/app/i18n';
import type { Language } from '../../src/content/language';

export function renderWithI18n(element: ReactElement, language: Language = 'en') {
  return render(<I18nextProvider i18n={createI18n(language)}>{element}</I18nextProvider>);
}
