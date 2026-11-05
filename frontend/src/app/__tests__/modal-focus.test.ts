// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectModalFocus } from '../modal-focus';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function press(key: string, shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
}

const button = (id: string) => document.getElementById(id) as HTMLButtonElement;

function newButton(id: string, disabled = false): HTMLButtonElement {
  const element = document.createElement('button');
  element.id = id;
  element.disabled = disabled;
  return element;
}

function openDialog(): HTMLElement {
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const input = document.createElement('input');
  input.id = 'middle';
  dialog.append(newButton('first'), newButton('off', true), input, newButton('last'));
  document.body.append(dialog);
  return dialog;
}

describe('T-A11Y: modal focus', () => {
  let disconnect: () => void;

  beforeEach(() => {
    document.body.replaceChildren(newButton('opener'));
    disconnect = connectModalFocus(document);
  });
  afterEach(() => {
    disconnect();
    document.body.replaceChildren();
  });

  it('wraps Tab from the last control to the first', () => {
    openDialog();
    button('last').focus();
    const event = press('Tab');
    expect(document.activeElement).toBe(button('first'));
    expect(event.defaultPrevented).toBe(true);
  });

  it('wraps Shift+Tab from the first control to the last', () => {
    openDialog();
    button('first').focus();
    press('Tab', true);
    expect(document.activeElement).toBe(button('last'));
  });

  it('leaves Tab alone inside the dialog, where the browser does it', () => {
    openDialog();
    button('first').focus();
    expect(press('Tab').defaultPrevented).toBe(false);
  });

  it('brings a focus that has escaped back in', () => {
    openDialog();
    button('opener').focus();
    press('Tab');
    expect(document.activeElement).toBe(button('first'));
  });

  it('does nothing with no dialog open', () => {
    button('opener').focus();
    expect(press('Tab').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(button('opener'));
  });

  it('moves the focus in when a dialog opens without taking it', async () => {
    button('opener').focus();
    const dialog = openDialog();
    await flush();
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('leaves the focus where a dialog has put it', async () => {
    button('opener').focus();
    openDialog();
    button('last').focus();
    await flush();
    expect(document.activeElement).toBe(button('last'));
  });

  it('gives the focus back to what opened the dialog', async () => {
    button('opener').focus();
    const dialog = openDialog();
    button('first').focus();
    await flush();
    dialog.remove();
    await flush();
    expect(document.activeElement).toBe(button('opener'));
  });

  it('does not fail if what opened the dialog has gone', async () => {
    button('opener').focus();
    const dialog = openDialog();
    button('first').focus();
    await flush();
    button('opener').remove();
    dialog.remove();
    await flush();
    expect(document.activeElement).toBe(document.body);
  });

  it('passes Escape to a dialog that has lost the focus', () => {
    const dialog = openDialog();
    const heard = vi.fn();
    dialog.addEventListener('keydown', (event) => heard(event.key));
    (document.activeElement as HTMLElement | null)?.blur();
    press('Escape');
    expect(heard).toHaveBeenCalledWith('Escape');
  });

  it('does not repeat an Escape that the dialog hears by itself', () => {
    const dialog = openDialog();
    const heard = vi.fn();
    dialog.addEventListener('keydown', heard);
    button('first').focus();
    press('Escape');
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('uses the dialog on top when there are two', () => {
    openDialog();
    const top = document.createElement('div');
    top.setAttribute('aria-modal', 'true');
    top.append(newButton('only'));
    document.body.append(top);
    button('only').focus();
    press('Tab');
    expect(document.activeElement).toBe(button('only'));
  });

  it('stops listening when disconnected', () => {
    openDialog();
    button('last').focus();
    disconnect();
    expect(press('Tab').defaultPrevented).toBe(false);
  });
});
