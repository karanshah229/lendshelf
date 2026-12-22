/**
 * A headed, side-scrolling row of covers (Home's New this week and Available to borrow, and the
 * Browse tab's Available now and New this week): at most `max` books, each with the owner's name
 * and an optional Ask button under it. "See all ›" always shows when given: the page it opens has
 * the full list plus search and filters.
 */
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Item, WithId } from '@lendshelf/core/types/model';

import { BROWSE_PREVIEW_MAX } from '@lendshelf/core/features/discover/browse-list';
import { CoverCard } from '@/features/shared/CoverCard';
import { SectionHeader } from '@/features/shared/ui';

/** Books in a row on Home (the same cap as the Browse tab's sections). */
export const HOME_ROW_MAX = BROWSE_PREVIEW_MAX;

export function CoverRow({
  title,
  count,
  description,
  items,
  max = HOME_ROW_MAX,
  nameOf,
  onSeeAll,
  onAsk,
  requestedItemIds,
  borrowedItemIds,
}: {
  title: string;
  /** Shown beside the title. */
  count?: number;
  description?: string;
  items: readonly WithId<Item>[];
  max?: number;
  nameOf(uid: string): string;
  onSeeAll?: () => void;
  onAsk?: (item: WithId<Item>) => void;
  requestedItemIds?: ReadonlySet<string>;
  borrowedItemIds?: ReadonlySet<string>;
}) {
  if (!items.length) return null;
  const shown = items.slice(0, max);
  return (
    <View>
      <SectionHeader title={title} count={count} description={description} onSeeAll={onSeeAll} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-4"
        contentContainerClassName="gap-3"
        contentContainerStyle={{ paddingHorizontal: 16 }}
      >
        {shown.map((item) => (
          <View key={item.id} className="w-28 justify-between gap-1.5">
            <CoverCard
              item={item}
              subtitle={nameOf(item.ownerId)}
              requestedByMe={requestedItemIds?.has(item.id)}
              borrowedByMe={borrowedItemIds?.has(item.id)}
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
      </ScrollView>
    </View>
  );
}
