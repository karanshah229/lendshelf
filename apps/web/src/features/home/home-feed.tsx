/**
 * Home's feed under Needs you: "What can I borrow now?" in a page that stays the same length
 * however big the circle gets. Each section is capped and hidden when empty, and a book appears
 * in one section only:
 *
 *   From your wishlist (3, See all → /wishlist) → New this week (6, See all → /browse/new)
 *   → Available to borrow (6 with Ask, See all → /browse/available) → Your circle is reading (4).
 */
import { BROWSE_PREVIEW_MAX } from '@lendshelf/core/features/discover/browse-list';
import { availableToBorrow, newThisWeek } from '@lendshelf/core/features/discover/highlights';
import {
  wishlistAvailability,
  wishlistAvailableNow,
} from '@lendshelf/core/features/wishlist/availability';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import type { Item, WithId } from '@lendshelf/core/types/model';
import { useMemo, useState } from 'react';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { AskDialog, type AskTarget } from '@/features/copy/ask-dialog';
import { BookRow, BookRows } from '@/features/discover/book-row';
import { CoverSection } from '@/features/discover/cover-grid';
import { CircleReading } from '@/features/reading/circle-reading';
import { AvailabilityLine } from '@/features/wishlist/availability-line';

/** Home shows this many wishlist matches; the rest are on the Wishlist page. */
export const HOME_WISHLIST_MAX = 3;
/** Books in a cover section on Home (the same cap as Browse's sections). */
export const HOME_ROW_MAX = BROWSE_PREVIEW_MAX;

export function HomeFeed({
  uid,
  items,
  networkItems,
  requestedItemIds,
  borrowedItemIds,
  nameOf,
}: {
  uid: string;
  /** Mine and the network's. */
  items: WithId<Item>[];
  networkItems: WithId<Item>[];
  requestedItemIds: ReadonlySet<string>;
  borrowedItemIds: ReadonlySet<string>;
  nameOf(uid: string): string;
}) {
  const { wishlist } = useWatches();
  const [askTarget, setAskTarget] = useState<AskTarget | null>(null);
  const ask = (item: WithId<Item>) =>
    setAskTarget({
      itemId: item.id,
      title: item.title,
      coverUrl: item.coverUrl,
      ownerName: nameOf(item.ownerId),
      ownerId: item.ownerId,
    });

  const myItems = useMemo(() => items.filter((i) => i.ownerId === uid), [items, uid]);
  const fromWishlist = useMemo(
    () => wishlistAvailableNow(wishlist, items, { uid, requestedItemIds, borrowedItemIds, nameOf }),
    [wishlist, items, uid, requestedItemIds, borrowedItemIds, nameOf]
  );
  const wishlistShown = useMemo(() => fromWishlist.slice(0, HOME_WISHLIST_MAX), [fromWishlist]);
  // Not repeated further down: the wishlist books shown above.
  const fresh = useMemo(
    () => newThisWeek(networkItems, { exclude: wishlistShown.map((m) => m.best.item) }),
    [networkItems, wishlistShown]
  );
  const available = useMemo(
    () =>
      availableToBorrow(networkItems, {
        // Not repeated: books in the sections above, and books I own myself.
        exclude: [
          ...fresh.slice(0, HOME_ROW_MAX),
          ...wishlistShown.map((m) => m.best.item),
          ...myItems,
        ],
        requestedItemIds,
        borrowedItemIds,
        limit: HOME_ROW_MAX,
      }),
    [networkItems, fresh, wishlistShown, myItems, requestedItemIds, borrowedItemIds]
  );
  // The pages behind "See all" don't leave out books shown higher up: their totals.
  const newTotal = useMemo(() => newThisWeek(networkItems).length, [networkItems]);
  const availableTotal = useMemo(
    () =>
      availableToBorrow(networkItems, {
        exclude: myItems,
        requestedItemIds,
        borrowedItemIds,
        limit: Infinity,
      }).length,
    [networkItems, myItems, requestedItemIds, borrowedItemIds]
  );

  return (
    <>
      {wishlistShown.length ? (
        <Section
          title="From your wishlist"
          count={fromWishlist.length}
          description="Books you want that a friend can lend now"
          seeAll="/wishlist"
        >
          <BookRows>
            {wishlistShown.map((m) => (
              <BookRow
                key={m.workId}
                title={m.best.item.title}
                authors={m.best.item.authors}
                coverUrl={m.best.item.coverUrl}
                to={`/book/${m.workId}`}
                meta={<AvailabilityLine availability={wishlistAvailability(m.summary, nameOf)} />}
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => ask(m.best.item)}
                    aria-label={`Ask ${nameOf(m.best.item.ownerId)} for ${m.best.item.title}`}
                  >
                    Ask
                  </Button>
                }
              />
            ))}
          </BookRows>
        </Section>
      ) : null}

      <CoverSection
        title="New this week"
        description="Just added by your circle"
        items={fresh}
        count={newTotal}
        max={HOME_ROW_MAX}
        nameOf={nameOf}
        requestedItemIds={requestedItemIds}
        borrowedItemIds={borrowedItemIds}
        seeAll="/browse/new"
      />

      <CoverSection
        title="Available to borrow"
        description="Ready now from your circle"
        items={available}
        count={availableTotal}
        max={HOME_ROW_MAX}
        nameOf={nameOf}
        onAsk={ask}
        seeAll="/browse/available"
      />

      <CircleReading uid={uid} nameOf={nameOf} />

      <AskDialog target={askTarget} onOpenChange={(open) => !open && setAskTarget(null)} />
    </>
  );
}
