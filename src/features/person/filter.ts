/**
 * Search and the "All" / "Available now" chips on a friend's Person page.
 */
import { filterByQuery } from '@/lib/search';

import type { FilterOption } from '@/features/shared/list-filter-bar';

export type PersonFilter = 'all' | 'available';

/** The search bar shows once someone shares more books than this. */
export const PERSON_SEARCH_FROM = 6;

export function showPersonSearch(bookCount: number): boolean {
  return bookCount > PERSON_SEARCH_FROM;
}

interface PersonCopy {
  title: string;
  authors: readonly string[];
  loanState: string;
  visibility: string;
}

/** Lendable and on the shelf: I could ask for it now. */
export function isAvailableNow(item: Pick<PersonCopy, 'loanState' | 'visibility'>): boolean {
  return item.loanState === 'available' && item.visibility === 'lendable';
}

export function personFilterOptions(
  items: readonly Pick<PersonCopy, 'loanState' | 'visibility'>[]
): FilterOption<PersonFilter>[] {
  return [
    { key: 'all', label: 'All', count: items.length },
    { key: 'available', label: 'Available now', count: items.filter(isAvailableNow).length },
  ];
}

/** The copies that match the chip and every word of the query (title or author). */
export function filterPersonItems<T extends PersonCopy>(
  items: readonly T[],
  { query, filter }: { query: string; filter: PersonFilter }
): T[] {
  const chosen = filter === 'available' ? items.filter(isAvailableNow) : items;
  return filterByQuery(chosen, query, (i) => ({ title: i.title, authors: i.authors }));
}
