import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../app/i18n';
import { NoWebGLMessage } from '../NoWebGLMessage';

describe('T-UI: NoWebGLMessage', () => {
  it.each(['en', 'es'] as const)('explains the problem in %s', (language) => {
    render(
      <I18nextProvider i18n={createI18n(language)}>
        <NoWebGLMessage />
      </I18nextProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('WebGL2');
  });
});
