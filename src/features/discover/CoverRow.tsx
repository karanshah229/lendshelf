/**
 * A side-scrolling row of covers for Home ("New this week", "Available to borrow"): at most
 * `HOME_ROW_MAX` books, each with the owner's name, and an optional Ask button under it. The
 * full list is one "See all" away on the Browse tab.
 */
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Item, WithId } from '@/types/model';

import { CoverCard } from '@/features/shared/CoverCard';
import { SectionHeader } from '@/features/shared/ui';

export const HOME_ROW_MAX = 12;

export function CoverRow({
  title,
  description,
  items,
  nameOf,
  onSeeAll,
  onAsk,
  requestedItemIds,
  borrowedItemIds,
}: {
  title: string;
  description?: string;
  items: readonly WithId<Item>[];
  nameOf(uid: string): string;
  /** Shown when there are more books than fit, or always when the full list adds something. */
  onSeeAll?: () => void;
  onAsk?: (item: WithId<Item>) => void;
  requestedItemIds?: ReadonlySet<string>;
  borrowedItemIds?: ReadonlySet<string>;
}) {
  if (!items.length) return null;
  return (
    <View>
      <SectionHeader
        title={title}
        description={description}
        action={
          onSeeAll ? (
            <Pressable
              onPress={onSeeAll}
              accessibilityRole="link"
              accessibilityLabel={`See all: ${title}`}
              // 48 dp itself: Android's accessibility check ignores hitSlop.
              className="-my-3 min-h-12 min-w-12 items-end justify-center active:opacity-70"
            >
              <Text className="text-sm font-medium text-primary">See all</Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-4"
        contentContainerClassName="gap-3"
        contentContainerStyle={{ paddingHorizontal: 16 }}
      >
        {items.slice(0, HOME_ROW_MAX).map((item) => (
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
