/**
 * Home's feed under Needs you (D4 Home, redesign of Dec 2026): "What can I borrow now?" in a page
 * that stays the same length however big the circle gets. Each section is capped and hidden when
 * empty, and a book appears in one section only:
 *
 *   From your wishlist (3, See all → Wishlist) → New this week (row of 12, See all → Browse) →
 *   Available to borrow (row of 12 with Ask, See all → Browse) → Your circle is reading (4).
 *
 * The circle row and Popular live on the Browse tab.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BookRow } from '@/components/book-row';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWatches } from '@/hooks/use-watches';
import type { Item, WithId } from '@/types/model';

import { AskDialog, type AskTarget } from '@/features/copy/AskDialog';
import { openBrowse } from '@/features/discover/browse-filter';
import { CoverRow, HOME_ROW_MAX } from '@/features/discover/CoverRow';
import { availableToBorrow, newThisWeek } from '@/features/discover/highlights';
import { CircleReading } from '@/features/reading/CircleReading';
import { SectionHeader } from '@/features/shared/ui';
import { wishlistAvailability, wishlistAvailableNow } from '@/features/wishlist/availability';
import { AvailabilityLine } from '@/features/wishlist/AvailabilityLine';

/** Home shows this many wishlist matches; the rest are on the Wishlist screen. */
export const HOME_WISHLIST_MAX = 3;

export function HomeFeed({
  uid,
  items,
  networkItems,
  requestedItemIds,
  borrowedItemIds,
  nameOf,
}: {
  uid: string;
  /** Mine + network. */
  items: WithId<Item>[];
  networkItems: WithId<Item>[];
  requestedItemIds: ReadonlySet<string>;
  /** Copies I'm borrowing right now ("With you"). */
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
    () =>
      newThisWeek(networkItems, {
        exclude: wishlistShown.map((m) => m.best.item),
      }),
    [networkItems, wishlistShown]
  );
  const available = useMemo(
    () =>
      availableToBorrow(networkItems, {
        // Not repeated: books on the rows above, and books I own myself.
        exclude: [
          ...fresh.slice(0, HOME_ROW_MAX),
          ...wishlistShown.map((m) => m.best.item),
          ...myItems,
        ],
        requestedItemIds,
        borrowedItemIds,
        limit: HOME_ROW_MAX + 1,
      }),
    [networkItems, fresh, wishlistShown, myItems, requestedItemIds, borrowedItemIds]
  );

  return (
    <View className="gap-8">
      {wishlistShown.length ? (
        <View>
          <SectionHeader
            title="From your wishlist"
            description="Books you want that a friend can lend now"
            action={
              fromWishlist.length > HOME_WISHLIST_MAX ? (
                <Pressable
                  onPress={() => router.push('/wishlist')}
                  accessibilityRole="link"
                  accessibilityLabel={`See all ${fromWishlist.length} wishlist books you can borrow`}
                  // 48 dp itself: Android's accessibility check ignores hitSlop.
                  className="-my-3 min-h-12 min-w-12 items-end justify-center active:opacity-70"
                >
                  <Text className="text-sm font-medium text-primary">See all</Text>
                </Pressable>
              ) : undefined
            }
          />
          <View className="gap-1">
            {wishlistShown.map((m) => (
              <View key={m.workId} className="flex-row items-center gap-2">
                <View className="flex-1">
                  <BookRow
                    title={m.best.item.title}
                    authors={m.best.item.authors}
                    coverUrl={m.best.item.coverUrl}
                    href={{ pathname: '/book/[workId]', params: { workId: m.workId } }}
                    meta={
                      <AvailabilityLine availability={wishlistAvailability(m.summary, nameOf)} />
                    }
                  />
                </View>
                <Button
                  size="sm"
                  variant="secondary"
                  className="min-h-12"
                  onPress={() => ask(m.best.item)}
                  accessibilityLabel={`Ask ${nameOf(m.best.item.ownerId)} for ${m.best.item.title}`}
                >
                  <Text>Ask</Text>
                </Button>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <CoverRow
        title="New this week"
        description="Just added by your circle"
        items={fresh}
        nameOf={nameOf}
        requestedItemIds={requestedItemIds}
        borrowedItemIds={borrowedItemIds}
        onSeeAll={() => openBrowse('new')}
      />

      <CoverRow
        title="Available to borrow"
        description="Ready now from your circle"
        items={available}
        nameOf={nameOf}
        onAsk={ask}
        onSeeAll={() => openBrowse('available')}
      />

      <CircleReading uid={uid} nameOf={nameOf} />

      <AskDialog target={askTarget} onOpenChange={(open) => !open && setAskTarget(null)} />
    </View>
  );
}
