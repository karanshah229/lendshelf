import { useSearchFocus } from '@lendshelf/core/features/search/search-focus';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';

import { Page } from '@/components/page';
import { BrowseHome } from '@/features/discover/browse-home';
import { BookSearch } from '@/features/search/book-search';

/** The last "Find a book" request this page has acted on (the store's counter only grows). */
let focusHandled = 0;

/**
 * Browse (/search): the "Does anyone have…?" search, and while nothing is typed, your circle
 * and its books. The query lives in the URL (?q=), so Back from a book returns to the results
 * and a search can be shared or bookmarked.
 */
export default function BrowsePage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const inputRef = useRef<HTMLInputElement>(null);
  const focusToken = useSearchFocus((s) => s.token);

  // "Find a book" (Loans', Reading's empty states) puts the cursor in the box.
  useEffect(() => {
    if (focusToken && focusToken !== focusHandled) {
      focusHandled = focusToken;
      inputRef.current?.focus();
    }
  }, [focusToken]);

  const setQuery = (q: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (q) next.set('q', q);
        else next.delete('q');
        return next;
      },
      { replace: true }
    );

  return (
    <Page title="Browse" width="wide">
      <BookSearch
        query={query}
        onQueryChange={setQuery}
        inputRef={inputRef}
        idle={<BrowseHome />}
      />
    </Page>
  );
}
