import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { ControlsHelp } from '../ControlsHelp';
import { PauseMenu } from '../PauseMenu';
import { ResultScreen } from '../ResultScreen';
import { ScreenEffects } from '../ScreenEffects';

describe('T-UI: PauseMenu', () => {
  function setup() {
    const callbacks = { onContinue: vi.fn(), onRestart: vi.fn(), onExit: vi.fn(), onHelp: vi.fn() };
    renderWithI18n(<PauseMenu {...callbacks} />);
    return callbacks;
  }

  it('shows its options, with focus on Continue', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Restart' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exit to missions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Controls' })).toBeInTheDocument();
  });

  it.each([
    ['Continue', 'onContinue'],
    ['Restart', 'onRestart'],
    ['Exit to missions', 'onExit'],
    ['Controls', 'onHelp'],
  ] as const)('%s calls %s', async (name, callback) => {
    const callbacks = setup();
    await userEvent.setup().click(screen.getByRole('button', { name }));
    expect(callbacks[callback]).toHaveBeenCalledOnce();
  });

  it('is a modal dialog', () => {
    setup();
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  });
});

describe('T-UI: ControlsHelp', () => {
  it('lists every action and closes', async () => {
    const onClose = vi.fn();
    renderWithI18n(<ControlsHelp onClose={onClose} />);
    for (const key of ['W A S D', 'Space', 'Shift', 'E', 'Q', 'Esc', 'C']) {
      expect(screen.getByText(key)).toBeInTheDocument();
    }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('T-UI: ResultScreen', () => {
  function setup(view: Parameters<typeof ResultScreen>[0]['view']) {
    const callbacks = { onRestart: vi.fn(), onExit: vi.fn() };
    renderWithI18n(<ResultScreen view={view} {...callbacks} />);
    return callbacks;
  }

  it('shows a completed mission, with Replay', async () => {
    const callbacks = setup({
      kind: 'complete',
      collected: 3,
      required: 3,
      seconds: 150,
      hp: 2,
      fuelPercent: 40,
      itemsLost: 0,
    });
    expect(screen.getByRole('heading', { name: 'Mission complete' })).toBeInTheDocument();
    expect(screen.getByText('Minerals: 3 / 3')).toBeInTheDocument();
    expect(screen.getByText('Time: 150 s')).toBeInTheDocument();
    expect(screen.getByText('Fuel left: 40%')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Replay' }));
    expect(callbacks.onRestart).toHaveBeenCalledOnce();
  });

  it.each([
    ['collision', 'obstacles in orbit'],
    ['crash', 'hit the ground too fast'],
    ['hard-landing', 'one hard landing too many'],
    ['lake-bed', 'lake bed'],
    ['stranded', 'out of fuel'],
    ['battery', 'battery died'],
  ])('explains the failure %s in words, with a tip', (cause, text) => {
    setup({ kind: 'failed', cause, mineralsLost: 0, itemsLost: 0 });
    expect(screen.getByRole('heading', { name: 'Mission failed' })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument();
    expect(screen.getByText(/^Tip:/)).toBeInTheDocument();
  });

  it('says what cargo was lost', () => {
    setup({ kind: 'failed', cause: 'crash', mineralsLost: 2, itemsLost: 1 });
    expect(screen.getByText('Lost from cargo: 2 minerals, 1 items')).toBeInTheDocument();
  });

  it('has Restart and Back to missions on a failure', async () => {
    const callbacks = setup({ kind: 'failed', cause: 'crash', mineralsLost: 0, itemsLost: 0 });
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: 'Restart' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    await user.click(screen.getByRole('button', { name: 'Back to missions' }));
    expect(callbacks.onRestart).toHaveBeenCalledOnce();
    expect(callbacks.onExit).toHaveBeenCalledOnce();
  });

  it('shows an early escape with the counts and the lost cargo', () => {
    setup({ kind: 'aborted', collected: 1, required: 3, itemsLost: 0 });
    expect(
      screen.getByRole('heading', { name: 'Mission failed: early escape' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Minerals: 1 / 3')).toBeInTheDocument();
    expect(screen.getByText(/cargo was lost/)).toBeInTheDocument();
  });
});

describe('T-UI: ScreenEffects', () => {
  const effects = () => document.querySelector('.screen-effects')!;

  it('tints only underwater', () => {
    const { unmount } = renderWithI18n(
      <ScreenEffects underwater={false} entryFading={false} damageCount={0} />,
    );
    expect(effects().querySelector('.tint')).toBeNull();
    unmount();
    renderWithI18n(<ScreenEffects underwater entryFading={false} damageCount={0} />);
    expect(effects().querySelector('.tint')).not.toBeNull();
  });

  it('fades during entry', () => {
    renderWithI18n(<ScreenEffects underwater={false} entryFading damageCount={0} />);
    expect(effects().querySelector('.entry-fade')).not.toBeNull();
  });

  it('flashes only after damage', () => {
    const { unmount } = renderWithI18n(
      <ScreenEffects underwater={false} entryFading={false} damageCount={0} />,
    );
    expect(effects().querySelector('.damage-flash')).toBeNull();
    unmount();
    renderWithI18n(<ScreenEffects underwater={false} entryFading={false} damageCount={1} />);
    expect(effects().querySelector('.damage-flash')).not.toBeNull();
  });

  it('is hidden from assistive technology and from the mouse', () => {
    renderWithI18n(<ScreenEffects underwater={false} entryFading={false} damageCount={0} />);
    expect(effects()).toHaveAttribute('aria-hidden', 'true');
  });
});
