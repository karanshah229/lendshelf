/**
 * Search and the "All" / "Available now" / "Waiting" chips on the Wishlist page. "Available
 * now" is the wishlist books someone in my circle can lend today; "Waiting" is the copies I'm
 * waiting to come back (the page's second section).
 */
import { filterByQuery } from '@/lib/search';

import type { FilterOption } from '@/features/shared/list-filter-bar';
import type { AvailabilityTone } from '@/features/wishlist/availability';

export type WishlistFilter = 'all' | 'available' | 'waiting';

/** The search bar shows once the page lists more entries than this. */
export const WISHLIST_SEARCH_FROM = 6;

export function showWishlistSearch(entryCount: number): boolean {
  return entryCount > WISHLIST_SEARCH_FROM;
}

interface WantRow {
  watch: { title: string };
  availability: { tone: AvailabilityTone };
  /** Authors, when known. */
  authors?: readonly string[];
}

interface BackRow {
  title: string;
  /** The owner's name, so "Asha" finds the copies I'm waiting for from her. */
  people?: readonly string[];
}

const isAvailable = (r: WantRow) => r.availability.tone === 'available';

export function wishlistFilterOptions(
  rows: readonly WantRow[],
  back: readonly BackRow[]
): FilterOption<WishlistFilter>[] {
  return [
    { key: 'all', label: 'All', count: rows.length + back.length },
    { key: 'available', label: 'Available now', count: rows.filter(isAvailable).length },
    { key: 'waiting', label: 'Waiting', count: back.length },
  ];
}

/** Both sections, narrowed by the chip and the query. */
export function filterWishlist<R extends WantRow, B extends BackRow>(
  rows: readonly R[],
  back: readonly B[],
  { query, filter }: { query: string; filter: WishlistFilter }
): { rows: R[]; back: B[] } {
  const wanted =
    filter === 'waiting' ? [] : filter === 'available' ? rows.filter(isAvailable) : rows;
  const waiting = filter === 'available' ? [] : back;
  return {
    rows: filterByQuery(wanted, query, (r) => ({ title: r.watch.title, authors: r.authors })),
    back: filterByQuery(waiting, query, (b) => ({ title: b.title, people: b.people })),
  };
}
