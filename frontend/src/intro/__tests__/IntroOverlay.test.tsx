import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../../../features/support/render-with-i18n';
import { IntroOverlay } from '../IntroOverlay';
import { IntroScene } from '../IntroScene';
import type { IntroView } from '../intro-view';

const start: IntroView = { started: false, paragraph: 0, exiting: false, muted: false };
const story: IntroView = { ...start, started: true };

function setup(view: IntroView) {
  const callbacks = { onBegin: vi.fn(), onSkip: vi.fn(), onToggleMute: vi.fn() };
  renderWithI18n(<IntroOverlay view={view} {...callbacks} />);
  return { ...callbacks, user: userEvent.setup() };
}

describe('T-UI: IntroOverlay', () => {
  it('shows the title, Begin with the focus, and Skip on the start screen', () => {
    setup(start);
    expect(screen.getByRole('heading', { name: 'Space Explorer 3D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Begin' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
  });

  it('has no mute toggle and no story on the start screen', () => {
    setup(start);
    expect(screen.queryByRole('button', { name: 'Mute music' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('intro-paragraph')).not.toBeInTheDocument();
  });

  it('reports Begin and Skip', async () => {
    const { onBegin, onSkip, user } = setup(start);
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onBegin).toHaveBeenCalledOnce();
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('shows the paragraph of the story, with its entrance', () => {
    setup({ ...story, paragraph: 1 });
    const paragraph = screen.getByTestId('intro-paragraph');
    expect(paragraph).toHaveTextContent('But such prosperity');
    expect(paragraph).toHaveClass('intro__paragraph--from-right');
    expect(screen.queryByRole('button', { name: 'Begin' })).not.toBeInTheDocument();
  });

  it('offers to mute, and to unmute when muted', async () => {
    const { onToggleMute, user } = setup(story);
    await user.click(screen.getByRole('button', { name: 'Mute music' }));
    expect(onToggleMute).toHaveBeenCalledOnce();
  });

  it('offers to unmute when muted', () => {
    setup({ ...story, muted: true });
    expect(screen.getByRole('button', { name: 'Unmute music' })).toBeInTheDocument();
  });

  it('marks the exit', () => {
    setup({ ...story, exiting: true });
    expect(screen.getByRole('dialog')).toHaveAttribute('data-exiting', 'true');
  });
});

describe('T-INTRO: IntroScene', () => {
  const active = () => screen.getByTestId('intro-scene-active');

  it('names the scene it draws, and hides it from assistive technology', () => {
    const { container } = render(<IntroScene paragraph={null} />);
    expect(active()).toHaveAttribute('data-scene', 'space');
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it.each([
    [0, 'city'],
    [2, 'departure'],
    [4, 'approach'],
  ])('draws paragraph index %i as %s', (paragraph, scene) => {
    const { container } = render(<IntroScene paragraph={paragraph} />);
    expect(active()).toHaveAttribute('data-scene', scene);
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('keeps the outgoing scene while the new one fades in', () => {
    const { container, rerender } = render(<IntroScene paragraph={1} />);
    rerender(<IntroScene paragraph={2} />);
    expect(active()).toHaveAttribute('data-scene', 'departure');
    expect(container.querySelector('.intro-scene__layer--out')).not.toBeNull();
  });

  it('draws the ship with no exhaust flame', () => {
    const { container } = render(<IntroScene paragraph={2} />);
    expect(container.querySelector('.intro-ship')).not.toBeNull();
    expect(container.querySelector('[class*="flame"]')).toBeNull();
  });
});
