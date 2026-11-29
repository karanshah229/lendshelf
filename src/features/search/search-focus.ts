import { router } from 'expo-router';
import { create } from 'zustand';

/**
 * "Find a book" (Loans' and Reading's empty states, E2a ii): go to the Search tab and put the
 * cursor in its box. A counter rather than a URL param, so no `?focus=` is left in the address
 * bar.
 */
export const useSearchFocus = create<{ token: number }>()(() => ({ token: 0 }));

export function goFindABook(): void {
  useSearchFocus.setState((s) => ({ token: s.token + 1 }));
  router.navigate('/search');
}
