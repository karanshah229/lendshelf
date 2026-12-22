/**
 * The Browse tab while nothing is typed in its search box (Dec 2026 page structure): a summary of
 * your circle. Your circle (avatars and + Invite), then three headed sections, each capped:
 * Available now (6, with Ask), New this week (6) and Popular in your circle (5 rows, hidden below
 * POPULAR_MIN_ENTRIES). "See all ›" opens the full list on /browse/<list>, with search and filters.
 */
import { BookOpen } from 'lucide-react-native';
import { View } from 'react-native';

import { BookRow } from '@/components/book-row';
import { EmptyState, LoadErrorState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Item, WithId } from '@lendshelf/core/types/model';

import { AskDialog } from '@/features/copy/AskDialog';
import {
  BROWSE_LIST_TITLES,
  BROWSE_POPULAR_PREVIEW_MAX,
  BROWSE_PREVIEW_MAX,
} from '@lendshelf/core/features/discover/browse-list';
import { CircleRow } from '@/features/discover/CircleRow';
import { CoverRow } from '@/features/discover/CoverRow';
import { openBrowseList } from '@lendshelf/core/features/discover/open-browse-list';
import {
  type PopularEntry,
  useAskTarget,
  useBrowseLists,
} from '@lendshelf/core/features/discover/use-browse-lists';
import { CoverCard } from '@/features/shared/CoverCard';
import { BookRowSkeletons, SectionHeader } from '@/features/shared/ui';

/** Covers in a 3-column grid, each with the owner's name and an optional Ask (list pages). */
export function BookGrid({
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

/** One Popular book: "3 friends have it · 1 available". */
export function PopularRow({ entry }: { entry: PopularEntry }) {
  return (
    <BookRow
      title={entry.title}
      authors={entry.authors}
      coverUrl={entry.copies.find((c) => c.coverUrl)?.coverUrl}
      href={{ pathname: '/book/[workId]', params: { workId: entry.workId } }}
      meta={`${entry.ownerCount} friends have it${entry.availableCount ? ` · ${entry.availableCount} available` : ''}`}
    />
  );
}

export function BrowseHome() {
  const {
    links,
    loading,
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
  } = useBrowseLists();
  const { target, ask, close } = useAskTarget(nameOf);

  if (loading) return <BookRowSkeletons count={4} />;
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

  return (
    <View className="gap-8">
      <CircleRow links={links} counts={counts} />

      {error ? (
        <LoadErrorState
          title={items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'}
          onRetry={retry}
        />
      ) : !networkItems.length ? (
        <EmptyState
          icon={BookOpen}
          title="Nothing shared yet"
          description="People in your circle haven’t shared any books yet. Their books show up here once they do."
        />
      ) : (
        <>
          {available.length ? (
            <CoverRow
              title={BROWSE_LIST_TITLES.available}
              count={available.length}
              description="Ready now from your circle"
              items={available}
              max={BROWSE_PREVIEW_MAX}
              nameOf={nameOf}
              onAsk={ask}
              requestedItemIds={requestedItemIds}
              borrowedItemIds={borrowedItemIds}
              onSeeAll={() => openBrowseList('available')}
            />
          ) : (
            <SectionHeader
              title={BROWSE_LIST_TITLES.available}
              description="Nothing free to borrow right now. Check back soon."
              className="mb-0"
            />
          )}

          <CoverRow
            title={BROWSE_LIST_TITLES.new}
            count={fresh.length}
            description="Just added by your circle"
            items={fresh}
            max={BROWSE_PREVIEW_MAX}
            nameOf={nameOf}
            requestedItemIds={requestedItemIds}
            borrowedItemIds={borrowedItemIds}
            onSeeAll={() => openBrowseList('new')}
          />

          {popular.length ? (
            <View>
              <SectionHeader
                title={BROWSE_LIST_TITLES.popular}
                count={popular.length}
                description="Books several friends own that you don’t"
                onSeeAll={() => openBrowseList('popular')}
              />
              <View className="gap-1">
                {popular.slice(0, BROWSE_POPULAR_PREVIEW_MAX).map((p) => (
                  <PopularRow key={p.workId} entry={p} />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}

      <AskDialog target={target} onOpenChange={(open) => !open && close()} />
    </View>
  );
}
