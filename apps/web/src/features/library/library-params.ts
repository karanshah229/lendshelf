/**
 * My books keeps its collection, quick filter, search and view in the URL
 * (`/my-books?shelf=…&filter=lent&q=dune&view=list`), so "See all" is a real link, Back works
 * and a filtered list can be bookmarked or opened in a new tab.
 */
import {
  ALL_SHELVES,
  type QuickFilter,
  type ShelfFilter,
} from '@lendshelf/core/features/library/filter';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export type LibraryView = 'grid' | 'list';

export interface LibraryParams {
  shelfId: ShelfFilter;
  filter: QuickFilter;
  query: string;
  view: LibraryView;
}

const FILTERS: readonly QuickFilter[] = ['all', 'lent', 'notLending', 'hidden'];

export const DEFAULT_LIBRARY_PARAMS: LibraryParams = {
  shelfId: ALL_SHELVES,
  filter: 'all',
  query: '',
  view: 'grid',
};

export function readLibraryParams(sp: URLSearchParams): LibraryParams {
  const filter = sp.get('filter');
  return {
    shelfId: sp.get('shelf') || ALL_SHELVES,
    filter: FILTERS.includes(filter as QuickFilter) ? (filter as QuickFilter) : 'all',
    query: sp.get('q') ?? '',
    view: sp.get('view') === 'list' ? 'list' : 'grid',
  };
}

/** Only the values that differ from the defaults, so the plain page stays `/my-books`. */
export function writeLibraryParams(p: LibraryParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (p.shelfId !== ALL_SHELVES) sp.set('shelf', p.shelfId);
  if (p.filter !== 'all') sp.set('filter', p.filter);
  if (p.query) sp.set('q', p.query);
  if (p.view !== 'grid') sp.set('view', p.view);
  return sp;
}

/** `/my-books` with these settings (e.g. a collection's "See all"). */
export function libraryHref(patch: Partial<LibraryParams> = {}): string {
  const qs = writeLibraryParams({ ...DEFAULT_LIBRARY_PARAMS, ...patch }).toString();
  return qs ? `/my-books?${qs}` : '/my-books';
}

/** The summary page: every collection, headed, with a capped preview. */
export function isSummary(p: Pick<LibraryParams, 'shelfId' | 'filter' | 'query'>): boolean {
  return p.shelfId === ALL_SHELVES && p.filter === 'all' && !p.query.trim();
}

/** The current settings, and a setter that writes them to the URL. */
export function useLibraryParams(): [LibraryParams, (patch: Partial<LibraryParams>) => void] {
  const [sp, setSp] = useSearchParams();
  const params = useMemo(() => readLibraryParams(sp), [sp]);
  const update = useCallback(
    (patch: Partial<LibraryParams>) => {
      const next = writeLibraryParams({ ...readLibraryParams(sp), ...patch });
      // Typing and the view toggle replace the entry; a new collection or filter is a step Back undoes.
      const replace = Object.keys(patch).every((k) => k === 'query' || k === 'view');
      setSp(next, { replace });
    },
    [sp, setSp]
  );
  return [params, update];
}
