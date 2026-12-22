import { create } from 'zustand';

import { platform } from '../../platform';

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
  platform().navigate('/search', 'navigate');
}

/**
 * Browse starts fresh each time you come back to it from another tab: the search box is
 * emptied (tab screens stay mounted, so it would otherwise keep the last search). Opening a
 * book from the results and coming back keeps the search.
 */
export const useBrowseReset = create<{ token: number }>()(() => ({ token: 0 }));

let lastTab: string | undefined;

/** Called with the focused tab's route name whenever the tab navigator's state changes. */
export function onTabChange(tab: string | undefined): void {
  if (lastTab === 'search' && tab !== 'search') {
    useBrowseReset.setState((s) => ({ token: s.token + 1 }));
  }
  lastTab = tab;
}
