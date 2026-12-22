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
import type { Item, WithId } from '@lendshelf/core/types/model';
import { BookOpen, Search, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router';

import { Page } from '@/components/page';
import { EmptyState, ErrorState, GridSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { AskDialog } from '@/features/copy/ask-dialog';
import { BookRows } from '@/features/discover/book-row';
import { CoverGrid, PopularRow } from '@/features/discover/cover-grid';
import { ListFilterBar } from '@/features/discover/list-filter-bar';

const NO_ITEMS: WithId<Item>[] = [];

const EMPTY: Record<BrowseList, { icon: LucideIcon; title: string; body: string }> = {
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
 * on Home and Browse: a count line, search (title, author or friend), filter chips (one per
 * friend, or Popular's All / Available now) and the list, 60 at a time.
 */
export default function BrowseListPage() {
  const { list: param } = useParams();
  const list = parseBrowseList(param);
  if (!list) return <Navigate to="/search" replace />;
  return <BrowseListView key={list} list={list} />;
}

function BrowseListView({ list }: { list: BrowseList }) {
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
    <Page
      title={BROWSE_LIST_TITLES[list]}
      description={loading || error ? undefined : browseCountLine(list, total)}
      back
      width={list === 'popular' ? 'default' : 'wide'}
    >
      {loading ? (
        <GridSkeletons count={12} />
      ) : error && !total ? (
        <ErrorState
          message={items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'}
          action={
            <Button variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          }
        />
      ) : !total ? (
        <EmptyState icon={empty.icon} title={empty.title} description={empty.body} />
      ) : (
        <div className="flex flex-col gap-4">
          <ListFilterBar
            query={query}
            onQueryChange={search}
            placeholder="Search by title, author or friend"
            options={options}
            selected={chip}
            onSelect={pick}
            filterLabel={list === 'popular' ? 'Show books' : 'Show books from'}
          />
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {filtered && found ? `${found} of ${total}` : ''}
          </p>
          {!found ? (
            <EmptyState
              icon={Search}
              title="No books match"
              description="Try a title, an author or a friend’s name."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    search('');
                    pick(ALL);
                  }}
                >
                  Show all
                </Button>
              }
            />
          ) : list === 'popular' ? (
            <BookRows>
              {popularResults.slice(0, limit).map((p) => (
                <PopularRow key={p.workId} entry={p} />
              ))}
            </BookRows>
          ) : (
            <CoverGrid
              items={coverResults.slice(0, limit)}
              subtitleOf={(i) => nameOf(i.ownerId)}
              onAsk={list === 'available' ? ask : undefined}
              askLabelOf={(i) => `Ask ${nameOf(i.ownerId)} for ${i.title}`}
              requestedItemIds={requestedItemIds}
              borrowedItemIds={borrowedItemIds}
            />
          )}
          {found > limit ? (
            <Button
              variant="outline"
              className="self-center"
              onClick={() => setLimit((n) => n + BROWSE_PAGE_SIZE)}
            >
              Show more
            </Button>
          ) : null}
        </div>
      )}
      <AskDialog target={target} onOpenChange={(open) => !open && close()} />
    </Page>
  );
}
