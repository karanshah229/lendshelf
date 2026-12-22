import { Search, X } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { cn } from '@lendshelf/core/lib/utils';

import { Chip } from '@/features/library/components/chip';

import type { FilterOption } from '@lendshelf/core/features/shared/filter-option';

export type { FilterOption } from '@lendshelf/core/features/shared/filter-option';

/**
 * Search box plus one row of filter chips, at the top of every "See all" list page (New this
 * week, Available now, Popular, Loan history…). Same look as the My books toolbar.
 *
 * Chips are optional; pass `options` with `selected`/`onSelect` to show them. The row scrolls
 * sideways only when large fonts make it wider than the screen.
 */
export function ListFilterBar<K extends string>({
  query,
  onQueryChange,
  placeholder,
  options,
  selected,
  onSelect,
  filterLabel,
  className,
}: {
  query: string;
  onQueryChange(q: string): void;
  /** Also the search box's accessible name, e.g. "Search by title, author or friend". */
  placeholder: string;
  options?: readonly FilterOption<K>[];
  selected?: K;
  onSelect?(key: K): void;
  /** Accessible name of the chip row, e.g. "Show loans". */
  filterLabel?: string;
  className?: string;
}) {
  return (
    <View className={cn('gap-1 pb-2', className)}>
      {/* min-h-12: the clear button's 48 dp target must fit inside this box, because touches
          outside it never reach the button on Android. */}
      <View className="relative min-h-12 justify-center">
        <View className="absolute left-3 z-10" pointerEvents="none">
          <Icon as={Search} size={16} className="text-muted-foreground" />
        </View>
        <Input
          value={query}
          onChangeText={onQueryChange}
          placeholder={placeholder}
          className="pl-9 pr-11"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={placeholder}
        />
        {query ? (
          <Pressable
            onPress={() => onQueryChange('')}
            className="absolute right-0 size-12 items-center justify-center rounded-full active:bg-accent"
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Icon as={X} size={16} className="text-muted-foreground" />
          </Pressable>
        ) : null}
      </View>
      {options?.length && onSelect ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2"
          keyboardShouldPersistTaps="handled"
          accessibilityLabel={filterLabel}
        >
          {options.map((o) => (
            <Chip
              key={o.key}
              label={o.label}
              count={o.count}
              selected={selected === o.key}
              onPress={() => onSelect(o.key)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
