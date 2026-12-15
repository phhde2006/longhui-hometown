import { useEffect } from 'react';

export function useDialogs() {
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    const focusable =
      'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]';
    let top: HTMLElement | undefined;
    let opener: HTMLElement | null = null;
    function sync() {
      const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'))
        .filter((d) => d.getClientRects().length)
        .sort(
          (a, b) =>
            (parseInt(getComputedStyle(a).zIndex) || 0) - (parseInt(getComputedStyle(b).zIndex) || 0),
        );
      const next = dialogs.at(-1);
      if (next === top) return;
      if (!top) opener = document.activeElement as HTMLElement;
      top = next;
      if (top) {
        top.tabIndex = -1;
        (top.querySelector<HTMLElement>('[data-dismiss]') ?? top).focus({ preventScroll: true });
      } else if (opener?.isConnected) opener.focus({ preventScroll: true });
    }
    function trap(e: KeyboardEvent) {
      if (!top || e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        top.querySelector<HTMLElement>('[data-dismiss]')?.click();
      } else if (e.key === 'Tab') {
        const list = Array.from(top.querySelectorAll<HTMLElement>(focusable)).filter(
          (n) => n.getClientRects().length > 0,
        );
        const i = list.indexOf(document.activeElement as HTMLElement);
        if (i < 0 || (!e.shiftKey && i === list.length - 1) || (e.shiftKey && i === 0)) {
          e.preventDefault();
          (e.shiftKey ? list.at(-1) : list[0])?.focus();
        }
      }
    }
    const observer = new MutationObserver(sync);
    observer.observe(main, { childList: true, subtree: true });
    sync();
    window.addEventListener('keydown', trap, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', trap, true);
    };
  }, []);
}
