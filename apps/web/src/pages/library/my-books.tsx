import {
  ALL_SHELVES,
  countCopies,
  filterCopies,
  type QuickFilter,
} from '@lendshelf/core/features/library/filter';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useMyShelves } from '@lendshelf/core/hooks/use-shelves';
import type { Item, Shelf, WithId } from '@lendshelf/core/types/model';
import { FolderCog, Lock, Plus, SearchX } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { Page } from '@/components/page';
import { Section } from '@/components/section';
import { EmptyState, ErrorState, GridSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { CopyCollection } from '@/features/library/copy-collection';
import {
  isSummary,
  libraryHref,
  useLibraryParams,
  type LibraryView,
} from '@/features/library/library-params';
import { LibraryToolbar } from '@/features/library/library-toolbar';
import { LibraryWelcome } from '@/features/library/library-welcome';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Books shown per collection on the summary page (one row of the wide grid). */
const PREVIEW = { grid: 6, list: 5 } as const;

const addHref = (shelfId: string) =>
  shelfId === ALL_SHELVES ? '/add' : `/add?shelfId=${encodeURIComponent(shelfId)}`;

/**
 * My books: every collection as a headed section with a capped preview and "See all"; choosing
 * a collection, a status filter or typing a search shows the full list (state in the URL).
 */
export default function MyBooksPage() {
  const { items, loading: itemsLoading, error: itemsError, retry: retryItems } = useMyItems();
  const { shelves, loading: shelvesLoading } = useMyShelves();
  const [params, setParams] = useLibraryParams();

  // A deleted collection (or a stale link) falls back to "All".
  const shelfId =
    params.shelfId === ALL_SHELVES || shelves.some((s) => s.id === params.shelfId)
      ? params.shelfId
      : ALL_SHELVES;
  const { filter, query, view } = params;

  const shelfById = useMemo(() => new Map(shelves.map((s) => [s.id, s])), [shelves]);
  const counts = useMemo(() => countCopies(items, shelfId), [items, shelfId]);
  const visible = useMemo(
    () => filterCopies(items, { shelfId, filter, query }),
    [items, shelfId, filter, query]
  );

  const loading = itemsLoading || shelvesLoading;
  const isEmptyLibrary = !loading && !itemsError && items.length === 0;
  // With one collection the summary would be that collection's full list anyway.
  const summary = isSummary({ shelfId, filter, query }) && shelves.length > 1;
  const currentShelf = shelfId === ALL_SHELVES ? null : (shelfById.get(shelfId) ?? null);

  const subtitle =
    loading || itemsError
      ? undefined
      : `${plural(items.length, 'book', 'books')} · ${plural(shelves.length, 'collection', 'collections')}`;

  return (
    <Page
      title={currentShelf?.name ?? 'My books'}
      description={subtitle}
      back={isSummary({ shelfId, filter, query }) ? undefined : '/my-books'}
      width="wide"
      actions={
        <>
          <Button variant="outline" asChild>
            <Link to="/shelves" aria-label="Collections">
              <FolderCog aria-hidden />
              <span className="hidden sm:inline">Collections</span>
            </Link>
          </Button>
          <Button asChild>
            <Link to={addHref(shelfId)} aria-label="Add a book">
              <Plus aria-hidden />
              <span className="hidden sm:inline">Add a book</span>
            </Link>
          </Button>
        </>
      }
    >
      {loading ? (
        <LibrarySkeleton />
      ) : itemsError ? (
        <ErrorState
          message="Couldn’t load your books"
          action={
            <Button variant="outline" onClick={retryItems}>
              Try again
            </Button>
          }
        />
      ) : isEmptyLibrary ? (
        <LibraryWelcome />
      ) : (
        <>
          <LibraryToolbar
            shelves={shelves}
            shelfId={shelfId}
            onShelfChange={(id) => setParams({ shelfId: id })}
            totalCount={items.length}
            counts={counts}
            filter={filter}
            onFilterChange={(f) => setParams({ filter: f })}
            query={query}
            onQueryChange={(q) => setParams({ query: q })}
            view={view}
            onViewChange={(v) => setParams({ view: v })}
          />
          {summary ? (
            <ShelfSummaries
              items={items}
              shelves={shelves}
              shelfById={shelfById}
              byShelf={counts.byShelf}
              view={view}
            />
          ) : visible.length ? (
            <CopyCollection
              items={visible}
              shelfById={shelfById}
              view={view}
              showShelf={shelfId === ALL_SHELVES}
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title={query ? 'No matches' : emptyTitle(filter)}
              description={
                query
                  ? `Nothing in ${currentShelf?.name ?? 'your books'} matches “${query.trim()}”.`
                  : emptyDescription(filter)
              }
              action={
                filter === 'all' && !query ? (
                  <Button asChild>
                    <Link to={addHref(shelfId)}>
                      <Plus aria-hidden />
                      Add a book here
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => setParams({ query: '', filter: 'all' })}>
                    Show all
                  </Button>
                )
              }
            />
          )}
        </>
      )}
    </Page>
  );
}

/** One headed section per collection: count, "See all", the newest few books. */
function ShelfSummaries({
  items,
  shelves,
  shelfById,
  byShelf,
  view,
}: {
  items: readonly WithId<Item>[];
  shelves: readonly WithId<Shelf>[];
  shelfById: ReadonlyMap<string, WithId<Shelf>>;
  byShelf: Record<string, number>;
  view: LibraryView;
}) {
  return (
    <div className="flex flex-col gap-8">
      {shelves.map((shelf) => {
        const count = byShelf[shelf.id] ?? 0;
        const preview = items.filter((i) => i.shelfId === shelf.id).slice(0, PREVIEW[view]);
        return (
          <Section
            key={shelf.id}
            id={`shelf-${shelf.id}`}
            title={shelf.name}
            count={count}
            seeAll={count ? libraryHref({ shelfId: shelf.id, view }) : undefined}
            description={
              shelf.isPublic ? undefined : (
                <span className="inline-flex items-center gap-1">
                  <Lock aria-hidden className="size-3" />
                  Private
                </span>
              )
            }
          >
            {preview.length ? (
              <CopyCollection items={preview} shelfById={shelfById} view={view} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3">
                <p className="text-sm text-muted-foreground">This collection is empty</p>
                <Button variant="outline" size="sm" asChild>
                  <Link to={addHref(shelf.id)}>
                    <Plus aria-hidden />
                    Add a book here
                  </Link>
                </Button>
              </div>
            )}
          </Section>
        );
      })}
    </div>
  );
}

function emptyTitle(filter: QuickFilter): string {
  if (filter === 'lent') return 'Nothing out with friends';
  if (filter === 'notLending') return 'Nothing set to Not lending';
  if (filter === 'hidden') return 'No hidden books';
  return 'This collection is empty';
}

function emptyDescription(filter: QuickFilter): string {
  if (filter === 'lent') return 'Books you lend to someone show up here with their due date.';
  if (filter === 'notLending')
    return 'People who have your number saved can see these books, but can’t ask to borrow them.';
  if (filter === 'hidden') return 'Hidden books are only visible to you.';
  return 'Add books to this collection, or move them here from a book’s page.';
}

function LibrarySkeleton() {
  return (
    // The skeleton grid is the one "Loading" status; the bars above it are decoration.
    <div className="flex flex-col gap-4">
      <div aria-hidden className="flex gap-2">
        {[64, 96, 80].map((w) => (
          <Skeleton key={w} className="h-8 rounded-full" style={{ width: w }} />
        ))}
      </div>
      <Skeleton aria-hidden className="h-10 w-full" />
      <GridSkeletons count={12} />
    </div>
  );
}
