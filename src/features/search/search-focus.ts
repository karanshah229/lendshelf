import { router } from 'expo-router';
import { create } from 'zustand';

/**
 * "Find a book" (Loans' and Reading's empty states, E2a ii), and tapping the Browse tab while
 * already on it: put the cursor in the Browse tab's search box. A counter rather than a URL param, so no `?focus=` is left in the address
 * bar.
 */
export const useSearchFocus = create<{ token: number }>()(() => ({ token: 0 }));

/** Put the cursor in the Browse tab's search box (opens the keyboard on a phone). */
export function focusSearch(): void {
  useSearchFocus.setState((s) => ({ token: s.token + 1 }));
}

export function goFindABook(): void {
  focusSearch();
  router.navigate('/search');
}
