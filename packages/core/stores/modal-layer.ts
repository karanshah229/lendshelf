import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * How many dialogs, alert dialogs and pickers are open. While any is, the screens behind them are
 * hidden from TalkBack (WCAG 2.4.3, 4.1.2): `aria-modal` from `@rn-primitives` maps to
 * `accessibilityViewIsModal`, which only iOS implements, so on Android a TalkBack user could
 * swipe out of an open dialog onto the screen and the tab bar behind it.
 */
export const useModalLayerStore = create<{ open: number }>()(() => ({ open: 0 }));

/** Rendered inside a dialog's content, which only mounts while the dialog is open. */
export function useModalLayer(): void {
  useEffect(() => {
    useModalLayerStore.setState((s) => ({ open: s.open + 1 }));
    return () => useModalLayerStore.setState((s) => ({ open: Math.max(0, s.open - 1) }));
  }, []);
}

export function ModalLayer(): null {
  useModalLayer();
  return null;
}
