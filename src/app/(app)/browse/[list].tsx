import { Redirect, useLocalSearchParams } from 'expo-router';
import { BookOpen, Search, Sparkles, TrendingUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { EmptyState, LoadErrorState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Item, WithId } from '@lendshelf/core/types/model';

import { AskDialog } from '@/features/copy/AskDialog';
import { BookGrid, PopularRow } from '@/features/discover/BrowseHome';
import {
  ALL,
  BROWSE_LIST_TITLES,
  BROWSE_PAGE_SIZE,
  browseCountLine,
  filterBrowseItems,
  filterPopular,
  ownerOptions,
  parseBrowseList,
  popularOptions,
  type BrowseList,
  type PopularFilter,
} from '@lendshelf/core/features/discover/browse-list';
import { useAskTarget, useBrowseLists } from '@lendshelf/core/features/discover/use-browse-lists';
import { ListFilterBar } from '@/features/shared/list-filter-bar';
import { BookRowSkeletons } from '@/features/shared/ui';

const NO_ITEMS: WithId<Item>[] = [];

const EMPTY: Record<BrowseList, { icon: typeof BookOpen; title: string; body: string }> = {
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

/**
 * A Browse list in full (/browse/available, /browse/new, /browse/popular), opened by "See all"
 * on Home and the Browse tab: a count line, search (title, author or friend), filter chips
 * (one per friend, or Popular's All / Available now) and the list, 60 at a time.
 */
export default function BrowseListScreen() {
  const { list: param } = useLocalSearchParams<{ list: string }>();
  const list = parseBrowseList(param);
  if (!list) return <Redirect href="/search" />;
  return <BrowseListPage key={list} list={list} />;
}

function BrowseListPage({ list }: { list: BrowseList }) {
  const {
    loading,
    error,
    retry,
    items,
    available,
    fresh,
    popular,
    requestedItemIds,
    borrowedItemIds,
    nameOf,
  } = useBrowseLists();
  const { target, ask, close } = useAskTarget(nameOf);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<string>(ALL);
  const [limit, setLimit] = useState(BROWSE_PAGE_SIZE);

  const covers = list === 'available' ? available : list === 'new' ? fresh : NO_ITEMS;
  const total = list === 'popular' ? popular.length : covers.length;
  const options = useMemo(
    () => (list === 'popular' ? popularOptions(popular) : ownerOptions(covers, nameOf)),
    [list, popular, covers, nameOf]
  );
  const coverResults = useMemo(
    () => filterBrowseItems(covers, { query, owner: chip, nameOf }),
    [covers, query, chip, nameOf]
  );
  const popularResults = useMemo(
    () => filterPopular(popular, { query, filter: chip as PopularFilter, nameOf }),
    [popular, query, chip, nameOf]
  );
  const found = list === 'popular' ? popularResults.length : coverResults.length;
  const filtered = !!query.trim() || chip !== ALL;

  // A new search or chip starts again from the first page.
  const search = (q: string) => {
    setQuery(q);
    setLimit(BROWSE_PAGE_SIZE);
  };
  const pick = (key: string) => {
    setChip(key);
    setLimit(BROWSE_PAGE_SIZE);
  };
  const empty = EMPTY[list];

  return (
    <Screen
      header={
        <ScreenHeader
          title={BROWSE_LIST_TITLES[list]}
          subtitle={loading || error ? undefined : browseCountLine(list, total)}
          back
        />
      }
    >
      <View className="w-full max-w-2xl gap-3 self-center">
        {loading ? (
          <BookRowSkeletons count={4} />
        ) : error && !total ? (
          <LoadErrorState
            title={items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'}
            onRetry={retry}
          />
        ) : !total ? (
          <EmptyState icon={empty.icon} title={empty.title} description={empty.body} />
        ) : (
          <>
            <ListFilterBar
              query={query}
              onQueryChange={search}
              placeholder="Search by title, author or friend"
              options={options}
              selected={chip}
              onSelect={pick}
              filterLabel={list === 'popular' ? 'Show books' : 'Show books from'}
            />
            {filtered && found ? (
              <Text className="px-1 text-xs text-muted-foreground">
                {found} of {total}
              </Text>
            ) : null}
            {!found ? (
              <EmptyState
                icon={Search}
                title="No books match"
                description="Try a title, an author or a friend’s name."
              >
                <Button
                  variant="secondary"
                  className="min-h-12"
                  onPress={() => {
                    search('');
                    pick(ALL);
                  }}
                >
                  <Text>Show all</Text>
                </Button>
              </EmptyState>
            ) : list === 'popular' ? (
              <View className="gap-1">
                {popularResults.slice(0, limit).map((p) => (
                  <PopularRow key={p.workId} entry={p} />
                ))}
              </View>
            ) : (
              <BookGrid
                items={coverResults.slice(0, limit)}
                nameOf={nameOf}
                onAsk={list === 'available' ? ask : undefined}
                requestedItemIds={requestedItemIds}
                borrowedItemIds={borrowedItemIds}
              />
            )}
            {found > limit ? (
              <Button
                variant="outline"
                className="min-h-12"
                onPress={() => setLimit((n) => n + BROWSE_PAGE_SIZE)}
              >
                <Text>Show more</Text>
              </Button>
            ) : null}
          </>
        )}
      </View>
      <AskDialog target={target} onOpenChange={(open) => !open && close()} />
    </Screen>
  );
}
