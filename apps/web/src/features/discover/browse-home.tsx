/**
 * The Browse tab while nothing is typed in its search box: a summary of your circle. Your
 * circle (avatars and + Invite), then three headed sections, each capped: Available now (with
 * Ask), New this week and Popular in your circle. "See all" opens /browse/<list>.
 */
import {
  BROWSE_LIST_TITLES,
  BROWSE_POPULAR_PREVIEW_MAX,
  BROWSE_PREVIEW_MAX,
} from '@lendshelf/core/features/discover/browse-list';
import { useAskTarget, useBrowseLists } from '@lendshelf/core/features/discover/use-browse-lists';
import { BookOpen } from 'lucide-react';

import { Section } from '@/components/section';
import { EmptyState, ErrorState, GridSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { AskDialog } from '@/features/copy/ask-dialog';

import { BookRows } from './book-row';
import { CircleRow } from './circle-row';
import { CoverSection, PopularRow, SectionNote } from './cover-grid';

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

  if (loading) return <GridSkeletons count={6} />;
  if (!links.length) {
    // Home and Contacts walk a new user through finding people; here, just the way there.
    return (
      <div className="flex flex-col gap-10">
        <CircleRow links={links} counts={counts} />
        <EmptyState
          icon={BookOpen}
          title="Your circle’s books show up here"
          description="Once people you know are on LendShelf, browse what they own and ask to borrow it."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <CircleRow links={links} counts={counts} />

      {error ? (
        <ErrorState
          message={items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'}
          action={
            <Button variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          }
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
            <CoverSection
              title={BROWSE_LIST_TITLES.available}
              count={available.length}
              description="Ready now from your circle"
              items={available}
              max={BROWSE_PREVIEW_MAX}
              nameOf={nameOf}
              onAsk={ask}
              requestedItemIds={requestedItemIds}
              borrowedItemIds={borrowedItemIds}
              seeAll="/browse/available"
            />
          ) : (
            <Section title={BROWSE_LIST_TITLES.available}>
              <SectionNote>Nothing free to borrow right now. Check back soon.</SectionNote>
            </Section>
          )}

          <CoverSection
            title={BROWSE_LIST_TITLES.new}
            count={fresh.length}
            description="Just added by your circle"
            items={fresh}
            max={BROWSE_PREVIEW_MAX}
            nameOf={nameOf}
            requestedItemIds={requestedItemIds}
            borrowedItemIds={borrowedItemIds}
            seeAll="/browse/new"
          />

          {popular.length ? (
            <Section
              title={BROWSE_LIST_TITLES.popular}
              count={popular.length}
              description="Books several friends own that you don’t"
              seeAll="/browse/popular"
            >
              <BookRows>
                {popular.slice(0, BROWSE_POPULAR_PREVIEW_MAX).map((p) => (
                  <PopularRow key={p.workId} entry={p} />
                ))}
              </BookRows>
            </Section>
          ) : null}
        </>
      )}

      <AskDialog target={target} onOpenChange={(open) => !open && close()} />
    </div>
  );
}
