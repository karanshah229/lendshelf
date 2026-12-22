import { router } from 'expo-router';
import { FolderCog, LayoutGrid, List, Lock, Search, X } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import {
  ALL_SHELVES,
  type LibraryCounts,
  type QuickFilter,
  type ShelfFilter,
} from '@lendshelf/core/features/library/filter';
import { cn } from '@lendshelf/core/lib/utils';
import type { Shelf, WithId } from '@lendshelf/core/types/model';

import { Chip } from './chip';

export type LibraryView = 'grid' | 'list';

export interface LibraryToolbarProps {
  shelves: WithId<Shelf>[];
  shelfId: ShelfFilter;
  onShelfChange(id: ShelfFilter): void;
  totalCount: number;
  counts: LibraryCounts;
  filter: QuickFilter;
  onFilterChange(f: QuickFilter): void;
  query: string;
  onQueryChange(q: string): void;
  view: LibraryView;
  onViewChange(v: LibraryView): void;
}

/** Collection switcher, search, quick filters and the grid/list toggle above My books. */
export function LibraryToolbar({
  shelves,
  shelfId,
  onShelfChange,
  totalCount,
  counts,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  view,
  onViewChange,
}: LibraryToolbarProps) {
  return (
    // Chips are 48 dp tall pressables around a 32 dp pill, so the rows need no extra padding.
    <View className="gap-1 pb-1">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 px-4"
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label="All"
          count={totalCount}
          selected={shelfId === ALL_SHELVES}
          onPress={() => onShelfChange(ALL_SHELVES)}
        />
        {shelves.map((s) => (
          <Chip
            key={s.id}
            label={s.name}
            icon={s.isPublic ? undefined : Lock}
            count={counts.byShelf[s.id] ?? 0}
            selected={shelfId === s.id}
            onPress={() => onShelfChange(s.id)}
            accessibilityLabel={`${s.name}${s.isPublic ? '' : ', private'}`}
          />
        ))}
        <Chip
          label="Manage"
          icon={FolderCog}
          onPress={() => router.push('/shelves')}
          className="border-dashed"
          accessibilityLabel="Manage collections"
        />
      </ScrollView>

      {/* The view toggle sits next to search so the status chips fit on one row at 375 px. */}
      <View className="flex-row items-center gap-2 px-4">
        {/* min-h-12: the clear button's 48 dp target must fit inside this box, because touches
            outside it never reach the button on Android. */}
        <View className="relative min-h-12 flex-1 justify-center">
          <View className="absolute left-3 z-10" pointerEvents="none">
            <Icon as={Search} size={16} className="text-muted-foreground" />
          </View>
          <Input
            value={query}
            onChangeText={onQueryChange}
            placeholder="Search your books"
            className="pl-9 pr-11"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search your books"
          />
          {query ? (
            <Pressable
              onPress={() => onQueryChange('')}
              className="absolute right-0 size-12 items-center justify-center rounded-full active:bg-accent"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              // 40 dp circle, 48 dp touch target (F8), inside the 48 dp box above.
            >
              <Icon as={X} size={16} className="text-muted-foreground" />
            </Pressable>
          ) : null}
        </View>
        {/* 48 dp tall so each segment's 48 dp target fits inside it (touches outside a parent
            never arrive on Android). The selected segment is filled (primary, 17.9:1); a
            `bg-accent` segment was 1.1:1 to the page, so the choice could not be seen (1.4.11). */}
        <View className="flex-row rounded-md border border-border">
          {(
            [
              { value: 'grid', icon: LayoutGrid, label: 'Grid view' },
              { value: 'list', icon: List, label: 'List view' },
            ] as const
          ).map((o) => (
            <Pressable
              key={o.value}
              onPress={() => onViewChange(o.value)}
              accessibilityRole="button"
              accessibilityLabel={o.label}
              accessibilityState={{ selected: view === o.value }}
              // 48 dp segment (F8): Android's checks measure the view, not hitSlop.
              className={cn(
                'min-h-12 w-12 items-center justify-center rounded-sm',
                view === o.value ? 'bg-primary' : 'active:bg-accent'
              )}
            >
              <Icon
                as={o.icon}
                size={16}
                className={view === o.value ? 'text-primary-foreground' : 'text-muted-foreground'}
              />
            </Pressable>
          ))}
        </View>
      </View>

      <View className="flex-row items-center px-4">
        {/* One row (D4); scrolls sideways only when large fonts make it wider than the screen. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="flex-1"
          contentContainerClassName="gap-2"
          keyboardShouldPersistTaps="handled"
        >
          <Chip label="All" selected={filter === 'all'} onPress={() => onFilterChange('all')} />
          <Chip
            label="Out"
            count={counts.lent}
            selected={filter === 'lent'}
            onPress={() => onFilterChange('lent')}
          />
          <Chip
            label="Not lending"
            count={counts.notLending}
            selected={filter === 'notLending'}
            onPress={() => onFilterChange('notLending')}
          />
          <Chip
            label="Hidden"
            count={counts.hidden}
            selected={filter === 'hidden'}
            onPress={() => onFilterChange('hidden')}
          />
        </ScrollView>
      </View>
    </View>
  );
}
