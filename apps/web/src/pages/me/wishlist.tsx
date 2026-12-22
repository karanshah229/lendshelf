import {
  circleCopiesForBook,
  summarizeCircleCopies,
} from '@lendshelf/core/features/book/circle-copies';
import {
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@lendshelf/core/features/shared/hooks';
import { focusSearch } from '@lendshelf/core/features/search/search-focus';
import { removeWatch, setWishlisted } from '@lendshelf/core/features/shared/mutations';
import {
  wishlistAvailability,
  type Availability,
} from '@lendshelf/core/features/wishlist/availability';
import {
  filterWishlist,
  showWishlistSearch,
  wishlistFilterOptions,
  type WishlistFilter,
} from '@lendshelf/core/features/wishlist/filter';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { useWork } from '@lendshelf/core/hooks/use-work';
import { itemStatus, type Watch, type WithId } from '@lendshelf/core/types/model';
import { BellRing, Heart, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { ListRow } from '@/components/list-row';
import { Page } from '@/components/page';
import { Section } from '@/components/section';
import { EmptyState, RowSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { BookRow } from '@/features/discover/book-row';
import { ListFilterBar } from '@/features/discover/list-filter-bar';
import { StatusBadge } from '@/components/status-badge';
import { toast, toastError } from '@/lib/toast';
import { AvailabilityLine } from '@/features/wishlist/availability-line';

function RemoveButton({ label, onRemove }: { label: string; onRemove(): Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      disabled={busy}
      aria-label={label}
      onClick={async () => {
        setBusy(true);
        try {
          await onRemove();
        } catch (e) {
          toastError(e);
          setBusy(false);
        }
      }}
    >
      <X className="text-muted-foreground" aria-hidden />
    </Button>
  );
}

function WishlistRow({
  watch,
  availability,
  onRemove,
}: {
  watch: WithId<Watch>;
  availability: Availability;
  onRemove(): Promise<void>;
}) {
  const { work } = useWork(watch.workId);
  return (
    <BookRow
      title={work?.title ?? watch.title}
      authors={work?.authors}
      coverUrl={work?.coverUrl}
      to={`/book/${watch.workId}`}
      meta={<AvailabilityLine availability={availability} />}
      action={<RemoveButton label={`Remove ${watch.title} from wishlist`} onRemove={onRemove} />}
    />
  );
}

/** Wishlist: Books I'll be told about, and copies I'm waiting to come back. */
export default function WishlistPage() {
  const uid = useUid();
  const { wishlist, back, loading } = useWatches();
  const { items, loading: itemsLoading } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const nameOf = useNameOf();

  const rows = useMemo(
    () =>
      wishlist
        .map((watch) => ({
          watch,
          availability: wishlistAvailability(
            summarizeCircleCopies(
              circleCopiesForBook(watch.workId, null, items, { uid, requestedItemIds, nameOf })
            ),
            nameOf
          ),
        }))
        .sort((a, b) => a.availability.rank - b.availability.rank),
    [wishlist, items, uid, requestedItemIds, nameOf]
  );
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const backRows = useMemo(
    () =>
      back.map((watch) => {
        const item = itemsById.get(watch.targetId);
        return { watch, item, title: watch.title, people: item ? [nameOf(item.ownerId)] : [] };
      }),
    [back, itemsById, nameOf]
  );

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<WishlistFilter>('all');
  const searchable = showWishlistSearch(rows.length + backRows.length);
  const filterOptions = useMemo(() => wishlistFilterOptions(rows, backRows), [rows, backRows]);
  const shown = useMemo(
    () =>
      searchable ? filterWishlist(rows, backRows, { query, filter }) : { rows, back: backRows },
    [searchable, rows, backRows, query, filter]
  );
  const clearFilters = () => {
    setQuery('');
    setFilter('all');
  };

  const removeFromWishlist = async (watch: WithId<Watch>) => {
    await setWishlisted(uid, { workId: watch.workId, title: watch.title }, false);
    // No undo: the row leaving the list is the feedback, and the Book page adds it back.
    toast.success('Removed from your wishlist');
  };

  const empty = !loading && !wishlist.length && !back.length;

  return (
    <Page title="Wishlist" description="We’ll tell you when someone in your circle has one" back>
      {loading ? (
        <RowSkeletons count={3} />
      ) : empty ? (
        <EmptyState
          icon={Heart}
          title="Your wishlist is empty"
          description="Add books you’d like to read. When someone you know adds one, we’ll let you know."
          action={
            <Button asChild>
              <Link to="/search" onClick={focusSearch}>
                <Search aria-hidden />
                Find books
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-10">
          {searchable ? (
            <ListFilterBar<WishlistFilter>
              query={query}
              onQueryChange={setQuery}
              placeholder="Search your wishlist"
              options={filterOptions}
              selected={filter}
              onSelect={setFilter}
              filterLabel="Show wishlist books"
            />
          ) : null}

          {searchable && !shown.rows.length && !shown.back.length ? (
            <EmptyState
              icon={Search}
              title="No books match"
              description={
                query.trim()
                  ? 'Try a different title, or a friend’s name.'
                  : filter === 'available'
                    ? 'None of your wishlist books are available right now.'
                    : 'You’re not waiting for any books to come back.'
              }
              action={
                <Button variant="outline" onClick={clearFilters}>
                  {query.trim() ? 'Clear search' : 'Show all'}
                </Button>
              }
            />
          ) : null}

          {shown.rows.length ? (
            <Section
              title="Books you want"
              count={shown.rows.length}
              description={
                itemsLoading
                  ? 'Checking your circle…'
                  : `${rows.filter((r) => r.availability.tone === 'available').length} available in your circle now`
              }
            >
              <ul className="flex flex-col divide-y rounded-xl border">
                {shown.rows.map(({ watch, availability }) => (
                  <li key={watch.id} className="p-1 pr-2">
                    <WishlistRow
                      watch={watch}
                      availability={availability}
                      onRemove={() => removeFromWishlist(watch)}
                    />
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {shown.back.length ? (
            <Section
              title="Waiting for it to come back"
              count={shown.back.length}
              description="You’ll get a notification when the owner marks it returned"
            >
              <ul className="flex flex-col divide-y rounded-xl border">
                {shown.back.map(({ watch, item }) => (
                  <li key={watch.id} className="p-1 pr-2">
                    <ListRow
                      to={`/copy/${watch.targetId}`}
                      leading={
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
                          <BellRing className="size-[18px] text-muted-foreground" aria-hidden />
                        </span>
                      }
                      title={watch.title}
                      meta={
                        item ? (
                          <span className="flex flex-wrap items-center gap-1.5 text-xs">
                            {nameOf(item.ownerId)}’s book
                            <StatusBadge status={itemStatus(item)} />
                          </span>
                        ) : (
                          <span className="text-xs">
                            {itemsLoading ? 'Checking…' : 'No longer shared with you'}
                          </span>
                        )
                      }
                      action={
                        <RemoveButton
                          label={`Stop waiting for ${watch.title}`}
                          onRemove={async () => {
                            await removeWatch(watch.id);
                            toast.success('You won’t be notified');
                          }}
                        />
                      }
                    />
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
      )}
    </Page>
  );
}
