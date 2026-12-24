/**
 * "Does anyone have…?": search the circle's books by title or author, then, under a divider,
 * books not in your circle (the Open Library catalogue, without the ones already listed).
 * While the box is empty, `idle` is shown instead of results. The query is controlled by the
 * page (Browse keeps it in the URL, so Back from a book returns to the same results).
 */
import {
  rankCircleCopies,
  summarizeCircleCopies,
} from '@lendshelf/core/features/book/circle-copies';
import { CATALOGUE_MIN_LENGTH } from '@lendshelf/core/features/discover/use-catalogue-search';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@lendshelf/core/features/shared/hooks';
import { wishlistAvailability } from '@lendshelf/core/features/wishlist/availability';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { bookKey, searchBooks } from '@lendshelf/core/lib/search';
import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';

import { OfflineHint } from '@/components/offline';
import { Section } from '@/components/section';
import { ErrorState, RowSkeletons } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/misc';
import { BookRow, BookRows } from '@/features/discover/book-row';
import { CatalogueResults } from '@/features/discover/catalogue-results';
import { AvailabilityLine } from '@/features/wishlist/availability-line';
import { useOnline } from '@/lib/use-online';

/** What a screen reader hears once typing pauses (the count is otherwise only visual). */
export function resultsAnnouncement(count: number): string {
  return count
    ? `${count} ${count === 1 ? 'book' : 'books'} in your circle`
    : 'No one in your circle has it';
}

export function BookSearch({
  query,
  onQueryChange,
  idle,
  inputRef,
}: {
  query: string;
  onQueryChange(q: string): void;
  /** Shown while nothing is typed. */
  idle?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const uid = useUid();
  const { items, loading, error, retry } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const nameOf = useNameOf();
  const searching = query.trim().length > 0;
  const online = useOnline();

  const results = useMemo(() => {
    if (!searching) return [];
    // Copies of one book filed under different catalogue records are one row ("2 editions").
    return searchBooks(items, query).map((g) => {
      const ranked = rankCircleCopies(g.copies, {
        uid,
        requestedItemIds,
        borrowedItemIds,
        nameOf,
      });
      const summary = summarizeCircleCopies(ranked);
      return {
        group: g,
        summary,
        availability: wishlistAvailability(summary, nameOf),
        coverUrl: g.copies.find((c) => c.coverUrl)?.coverUrl ?? null,
      };
    });
  }, [items, query, searching, uid, requestedItemIds, borrowedItemIds, nameOf]);

  // Say how many books matched once typing pauses; focus stays in the box (WCAG 4.1.3).
  const [announcement, setAnnouncement] = useState('');
  const resultCount = results.length;
  useEffect(() => {
    if (!searching || loading) return;
    const t = setTimeout(() => setAnnouncement(resultsAnnouncement(resultCount)), 800);
    return () => clearTimeout(t);
  }, [query, searching, loading, resultCount]);

  const catalogueVisible = searching && query.trim().length >= CATALOGUE_MIN_LENGTH;
  // Books already listed under In your circle are left out of Not in your circle.
  const inCircle = useMemo(
    () => ({
      workIds: new Set(results.flatMap((r) => r.group.workIds)),
      keys: new Set(results.map((r) => bookKey(r.group.title, r.group.authors))),
    }),
    [results]
  );

  const localRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? localRef;

  return (
    <div className="flex flex-col gap-8">
      <form
        role="search"
        className="relative max-w-2xl"
        onSubmit={(e) => e.preventDefault()}
        aria-label="Search books"
      >
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          ref={ref}
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.preventDefault();
              onQueryChange('');
            }
          }}
          placeholder="Does anyone have…?"
          aria-label="Does anyone have…? Search by title or author"
          autoComplete="off"
          className="h-12 pl-11 pr-12 text-base [&::-webkit-search-cancel-button]:hidden"
        />
        {searching ? (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full"
            onClick={() => {
              onQueryChange('');
              ref.current?.focus();
            }}
            aria-label="Clear search"
          >
            <X aria-hidden />
          </Button>
        ) : null}
      </form>
      <p className="sr-only" aria-live="polite">
        {searching ? announcement : ''}
      </p>

      {!searching ? (
        idle
      ) : (
        <div className="flex max-w-3xl flex-col gap-8">
          {loading ? (
            <RowSkeletons count={3} />
          ) : error && !results.length ? (
            <ErrorState
              message="Couldn’t search your circle"
              action={
                <Button variant="outline" size="sm" onClick={retry}>
                  Try again
                </Button>
              }
            />
          ) : results.length ? (
            <Section
              title="In your circle"
              description={`${results.length} ${results.length === 1 ? 'book' : 'books'}`}
            >
              <BookRows>
                {results.map(({ group, summary, availability, coverUrl }) => (
                  <BookRow
                    key={group.workId}
                    title={group.title}
                    authors={group.authors}
                    coverUrl={coverUrl}
                    to={`/book/${group.workId}`}
                    meta={
                      // Only my copies: the "You own it" badge says it.
                      availability.tone === 'mine' ? undefined : (
                        <AvailabilityLine availability={availability} />
                      )
                    }
                    badge={
                      summary.mineCount || group.workIds.length > 1 ? (
                        <>
                          {summary.mineCount ? <Badge variant="outline">You own it</Badge> : null}
                          {group.workIds.length > 1 ? (
                            <Badge variant="secondary">{group.workIds.length} editions</Badge>
                          ) : null}
                        </>
                      ) : undefined
                    }
                  />
                ))}
              </BookRows>
            </Section>
          ) : (
            <Section title="In your circle">
              <p className="text-sm text-muted-foreground">No one in your circle has it</p>
            </Section>
          )}

          {catalogueVisible ? (
            <>
              <Separator />
              {online ? (
                <CatalogueResults query={query} exclude={inCircle} />
              ) : (
                <Section title="Not in your circle">
                  <OfflineHint>Searching beyond your circle needs a connection.</OfflineHint>
                </Section>
              )}
            </>
          ) : !loading && !results.length ? (
            <p className="text-sm text-muted-foreground">Keep typing to look beyond your circle.</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
