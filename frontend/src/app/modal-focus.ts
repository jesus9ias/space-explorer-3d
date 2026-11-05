const MODAL = '[aria-modal="true"]';
const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

/**
 * Keeps the keyboard inside the open dialog, and hands the focus back when it closes (spec 10.3).
 * Every dialog gets this by being marked as modal, so that ui stays presentational (D-30).
 */
export function connectModalFocus(doc: Document): () => void {
  let wasOpen = false;
  let opener: HTMLElement | null = null;

  const topModal = (): HTMLElement | null => {
    const modals = doc.querySelectorAll<HTMLElement>(MODAL);
    return modals[modals.length - 1] ?? null;
  };
  const focusables = (modal: HTMLElement) => [...modal.querySelectorAll<HTMLElement>(FOCUSABLE)];

  const onKeyDown = (event: KeyboardEvent) => {
    const modal = topModal();
    if (!modal) return;

    if (event.key === 'Escape') {
      // Each dialog listens for Escape itself, which it cannot hear with the focus elsewhere.
      if (!modal.contains(event.target as Node)) {
        modal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
      return;
    }
    if (event.key !== 'Tab') return;

    const controls = focusables(modal);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = doc.activeElement;
    const outside = !active || !modal.contains(active);
    if (outside) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    if (!target.closest?.(MODAL)) opener = target;
  };

  const observer = new MutationObserver(() => {
    const modal = topModal();
    if (modal) {
      wasOpen = true;
      const active = doc.activeElement;
      if (!active || active === doc.body || !modal.contains(active)) focusables(modal)[0]?.focus();
    } else if (wasOpen) {
      wasOpen = false;
      if (opener?.isConnected) opener.focus();
      opener = null;
    }
  });
  observer.observe(doc.body, { childList: true, subtree: true });

  doc.addEventListener('keydown', onKeyDown, { capture: true });
  doc.addEventListener('focusin', onFocusIn);

  return () => {
    observer.disconnect();
    doc.removeEventListener('keydown', onKeyDown, { capture: true });
    doc.removeEventListener('focusin', onFocusIn);
  };
}
