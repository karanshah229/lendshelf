/**
 * The data behind the Browse tab and its list pages: your circle, and the full Available now,
 * New this week and Popular lists (uncapped; the screens cap or page them).
 */
import { useMemo, useState } from 'react';

import { useUid } from '@/hooks/use-auth';
import { useLinks } from '@/hooks/use-links';
import type { Item, WithId } from '@/types/model';

import { circleCopiesForBook, summarizeCircleCopies } from '@/features/book/circle-copies';
import type { AskTarget } from '@/features/copy/ask-target';
import {
  availableToBorrow,
  countByOwner,
  newThisWeek,
  POPULAR_MIN_ENTRIES,
  popularInCircle,
} from '@/features/discover/highlights';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@/features/shared/hooks';

export function useBrowseLists() {
  const uid = useUid();
  const { links, loading: linksLoading } = useLinks();
  const { items, networkItems, loading, error, retry } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const nameOf = useNameOf();

  const myItems = useMemo(() => items.filter((i) => i.ownerId === uid), [items, uid]);
  const counts = useMemo(() => countByOwner(networkItems), [networkItems]);
  const available = useMemo(
    () =>
      availableToBorrow(networkItems, {
        exclude: myItems,
        requestedItemIds,
        borrowedItemIds,
        limit: Infinity,
      }),
    [networkItems, myItems, requestedItemIds, borrowedItemIds]
  );
  const fresh = useMemo(() => newThisWeek(networkItems), [networkItems]);
  const popular = useMemo(() => {
    const list = popularInCircle(networkItems, { limit: Infinity, exclude: myItems });
    if (list.length < POPULAR_MIN_ENTRIES) return [];
    return list.map((p) => ({
      ...p,
      availableCount: summarizeCircleCopies(
        circleCopiesForBook(p.workId, null, p.copies, { uid, requestedItemIds, borrowedItemIds })
      ).availableCount,
    }));
  }, [networkItems, myItems, uid, requestedItemIds, borrowedItemIds]);

  return {
    links,
    loading: linksLoading || loading,
    error,
    retry,
    items,
    networkItems,
    counts,
    available,
    fresh,
    popular,
    requestedItemIds,
    borrowedItemIds,
    nameOf,
  };
}

export type PopularEntry = ReturnType<typeof useBrowseLists>['popular'][number];

/** The Ask sheet's target, set from a book's Ask button. */
export function useAskTarget(nameOf: (uid: string) => string) {
  const [target, setTarget] = useState<AskTarget | null>(null);
  const ask = (item: WithId<Item>) =>
    setTarget({
      itemId: item.id,
      title: item.title,
      coverUrl: item.coverUrl,
      ownerName: nameOf(item.ownerId),
      ownerId: item.ownerId,
    });
  return { target, ask, close: () => setTarget(null) };
}
