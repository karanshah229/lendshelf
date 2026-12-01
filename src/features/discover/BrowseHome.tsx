/**
 * The Browse tab while nothing is typed in its search box (redesign of Dec 2026): your circle
 * (avatars and + Invite), then one full list picked with chips: Available now, New this week or
 * Popular. Home shows capped rows of the first two; "See all" there opens this tab on that list.
 */
import { BookOpen, Sparkles, TrendingUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { BookRow } from '@/components/book-row';
import { EmptyState, LoadErrorState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useUid } from '@/hooks/use-auth';
import { useLinks } from '@/hooks/use-links';
import type { Item, WithId } from '@/types/model';

import { circleCopiesForBook, summarizeCircleCopies } from '@/features/book/circle-copies';
import { AskDialog, type AskTarget } from '@/features/copy/AskDialog';
import {
  BROWSE_FILTERS,
  setBrowseFilter,
  useBrowseFilter,
  type BrowseFilter,
} from '@/features/discover/browse-filter';
import { CircleRow } from '@/features/discover/CircleRow';
import {
  availableToBorrow,
  countByOwner,
  newThisWeek,
  POPULAR_MIN_ENTRIES,
  popularInCircle,
} from '@/features/discover/highlights';
import { CoverCard } from '@/features/shared/CoverCard';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@/features/shared/hooks';
import { BookRowSkeletons } from '@/features/shared/ui';

/** Lists on Browse stop here; past that, search is the faster way in. */
const BROWSE_MAX = 60;

const EMPTY: Record<BrowseFilter, { icon: typeof BookOpen; title: string; body: string }> = {
  available: {
    icon: BookOpen,
    title: 'Nothing free to borrow right now',
    body: 'Every book in your circle is lent out or yours. Check back soon.',
  },
  new: {
    icon: Sparkles,
    title: 'Nothing new this week',
    body: 'Books your circle adds show up here for a week.',
  },
  popular: {
    icon: TrendingUp,
    title: 'Not enough to rank yet',
    body: 'Popular shows books several friends own. It fills in as your circle adds more.',
  },
};

function BookGrid({
  items,
  nameOf,
  onAsk,
  requestedItemIds,
  borrowedItemIds,
}: {
  items: readonly WithId<Item>[];
  nameOf(uid: string): string;
  onAsk?: (item: WithId<Item>) => void;
  requestedItemIds: ReadonlySet<string>;
  borrowedItemIds: ReadonlySet<string>;
}) {
  return (
    <View className="-mx-1.5 flex-row flex-wrap">
      {items.map((item) => (
        <View key={item.id} className="mb-4 w-1/3 justify-between gap-1.5 px-1.5">
          <CoverCard
            item={item}
            subtitle={nameOf(item.ownerId)}
            requestedByMe={requestedItemIds.has(item.id)}
            borrowedByMe={borrowedItemIds.has(item.id)}
          />
          {onAsk ? (
            <Button
              size="sm"
              variant="secondary"
              className="min-h-12"
              onPress={() => onAsk(item)}
              accessibilityLabel={`Ask ${nameOf(item.ownerId)} for ${item.title}`}
            >
              <Text>Ask</Text>
            </Button>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function BrowseHome() {
  const uid = useUid();
  const filter = useBrowseFilter((s) => s.filter);
  const { links, loading: linksLoading } = useLinks();
  const { items, networkItems, loading, error, retry } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const nameOf = useNameOf();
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
  const counts = useMemo(() => countByOwner(networkItems), [networkItems]);
  const available = useMemo(
    () =>
      availableToBorrow(networkItems, {
        exclude: myItems,
        requestedItemIds,
        borrowedItemIds,
        limit: BROWSE_MAX,
      }),
    [networkItems, myItems, requestedItemIds, borrowedItemIds]
  );
  const fresh = useMemo(() => newThisWeek(networkItems).slice(0, BROWSE_MAX), [networkItems]);
  const popular = useMemo(() => {
    const list = popularInCircle(networkItems, { limit: 20, exclude: myItems });
    return list.length >= POPULAR_MIN_ENTRIES ? list : [];
  }, [networkItems, myItems]);

  if (linksLoading || loading) return <BookRowSkeletons count={4} />;
  if (!links.length) {
    // Home and Contacts walk a new user through finding people; here, just the way there.
    return (
      <View className="gap-8">
        <CircleRow links={links} counts={counts} />
        <EmptyState
          icon={BookOpen}
          title="Your circle’s books show up here"
          description="Once people you know are on LendShelf, browse what they own and ask to borrow it."
        />
      </View>
    );
  }

  const count =
    filter === 'available' ? available.length : filter === 'new' ? fresh.length : popular.length;
  const empty = EMPTY[filter];

  return (
    <View className="gap-6">
      <CircleRow links={links} counts={counts} />

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={filter}
        onValueChange={(v) => v && setBrowseFilter(v as BrowseFilter)}
        className="w-full"
        accessibilityLabel="Which books to show"
      >
        {BROWSE_FILTERS.map((f, i) => (
          <ToggleGroupItem
            key={f.value}
            value={f.value}
            aria-label={f.label}
            isFirst={i === 0}
            isLast={i === BROWSE_FILTERS.length - 1}
            className="min-h-12 flex-1 px-2"
          >
            <Text className="text-[13px]">{f.label}</Text>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {error ? (
        <LoadErrorState
          title={items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'}
          onRetry={retry}
        />
      ) : !count ? (
        <EmptyState icon={empty.icon} title={empty.title} description={empty.body} />
      ) : filter === 'popular' ? (
        <View className="gap-1">
          <Text className="px-1 pb-1 text-xs text-muted-foreground">
            Books several friends own that you don’t
          </Text>
          {popular.map((p) => {
            const summary = summarizeCircleCopies(
              circleCopiesForBook(p.workId, null, p.copies, {
                uid,
                requestedItemIds,
                borrowedItemIds,
              })
            );
            return (
              <BookRow
                key={p.workId}
                title={p.title}
                authors={p.authors}
                coverUrl={p.copies.find((c) => c.coverUrl)?.coverUrl}
                href={{ pathname: '/book/[workId]', params: { workId: p.workId } }}
                meta={`${p.ownerCount} friends have it${summary.availableCount ? ` · ${summary.availableCount} available` : ''}`}
              />
            );
          })}
        </View>
      ) : (
        <View className="gap-2">
          <Text className="px-1 text-xs text-muted-foreground">
            {filter === 'available'
              ? `${count} ${count === 1 ? 'book' : 'books'} you can ask for now`
              : `${count} ${count === 1 ? 'book' : 'books'} added in the last 7 days`}
          </Text>
          <BookGrid
            items={filter === 'available' ? available : fresh}
            nameOf={nameOf}
            onAsk={filter === 'available' ? ask : undefined}
            requestedItemIds={requestedItemIds}
            borrowedItemIds={borrowedItemIds}
          />
        </View>
      )}

      <AskDialog target={askTarget} onOpenChange={(open) => !open && setAskTarget(null)} />
    </View>
  );
}
