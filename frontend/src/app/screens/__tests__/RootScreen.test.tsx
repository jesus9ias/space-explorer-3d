import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../i18n';
import { RootScreen } from '../RootScreen';

function renderRoot(webgl2: boolean) {
  return render(
    <I18nextProvider i18n={createI18n('en')}>
      <RootScreen webgl2={webgl2} />
    </I18nextProvider>,
  );
}

describe('RootScreen', () => {
  it('shows the title when WebGL2 is available', () => {
    renderRoot(true);
    expect(screen.getByRole('heading', { name: 'Space Explorer 3D' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a message and no title without WebGL2', () => {
    renderRoot(false);
    expect(screen.getByRole('alert')).toHaveTextContent('WebGL2');
    expect(screen.queryByRole('heading', { name: 'Space Explorer 3D' })).not.toBeInTheDocument();
  });

  it('switches the title to Spanish and back', async () => {
    const user = userEvent.setup();
    renderRoot(true);

    await user.click(screen.getByRole('button', { name: 'Español' }));
    expect(screen.getByRole('heading', { name: 'Explorador Espacial 3D' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('heading', { name: 'Space Explorer 3D' })).toBeInTheDocument();
  });

  it('keeps the document language in step', async () => {
    const user = userEvent.setup();
    renderRoot(true);
    expect(document.documentElement.lang).toBe('en');

    await user.click(screen.getByRole('button', { name: 'Español' }));
    expect(document.documentElement.lang).toBe('es');
  });
});
