const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0
  );
}

export function getFirstFocusable(container: HTMLElement, preferredSelector?: string): HTMLElement | null {
  if (preferredSelector) {
    const preferred = container.querySelector<HTMLElement>(preferredSelector);
    if (preferred) return preferred;
  }
  return getFocusableElements(container)[0] ?? container;
}

export function trapFocusWithin(container: HTMLElement, event: KeyboardEvent, doc: Document): void {
  if (event.key !== 'Tab') return;

  const focusables = getFocusableElements(container);
  if (focusables.length === 0) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = doc.activeElement as HTMLElement | null;

  if (event.shiftKey) {
    if (!active || active === first || !container.contains(active)) {
      event.preventDefault();
      last.focus();
    }
  } else if (!active || active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}
