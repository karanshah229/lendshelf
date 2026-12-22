import { circleCopiesForBook } from '@lendshelf/core/features/book/circle-copies';
import { cleanDescription } from '@lendshelf/core/features/book/description';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@lendshelf/core/features/shared/hooks';
import { useMyProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useVisibleReviews } from '@lendshelf/core/hooks/use-reviews';
import { useWork } from '@lendshelf/core/hooks/use-work';
import { BookOpen, BookPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Page } from '@/components/page';
import { Section } from '@/components/section';
import { EmptyState, RowSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { CircleCopiesList, NoCopiesCard } from '@/features/book/circle-copies-list';
import { AskDialog, type AskTarget } from '@/features/copy/ask-dialog';
import { ReadingPanel } from '@/features/reading/reading-panel';
import { ExpandableText } from '@/features/reviews/expandable-text';
import { ReviewList } from '@/features/reviews/review-list';
import { Stars } from '@/features/reviews/stars';
import { useWishlistToggle, WishlistButton } from '@/features/wishlist/wishlist-button';

/**
 * Book page: the shared record for all copies and editions of a book. On wide screens, the
 * cover, details and actions on the left; who has it, reading, About and reviews on the right.
 */
export default function BookPage() {
  const { workId = '' } = useParams();
  const navigate = useNavigate();
  const uid = useUid();
  const { profile } = useMyProfile();
  const { work, loading } = useWork(workId);
  const reviews = useVisibleReviews(workId);
  const { items, loading: copiesLoading } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const nameOf = useNameOf();
  const [askTarget, setAskTarget] = useState<AskTarget | null>(null);
  const wish = useWishlistToggle(workId, work?.title ?? '');

  const { mine, others } = useMemo(
    () =>
      circleCopiesForBook(workId, work, items, {
        uid,
        requestedItemIds,
        borrowedItemIds,
        nameOf,
      }),
    [workId, work, items, uid, requestedItemIds, borrowedItemIds, nameOf]
  );
  const description = useMemo(() => cleanDescription(work?.description), [work?.description]);

  if (loading) {
    return (
      <Page title="Book" back width="wide">
        <div role="status" aria-label="Loading" className="flex gap-6">
          <Skeleton className="aspect-[2/3] w-40 shrink-0" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-10 w-40" />
          </div>
        </div>
      </Page>
    );
  }

  if (!work) {
    return (
      <Page title="Book" back>
        <EmptyState
          icon={BookOpen}
          title="Book not found"
          description="It may have been removed, or it isn’t shared with you."
          action={
            <Button variant="outline" onClick={() => void navigate(-1)}>
              Go back
            </Button>
          }
        />
      </Page>
    );
  }

  // The heart is hidden when I own a copy.
  const showWishlist = !copiesLoading && !mine.length;
  // Only the creator can attach copies to a custom book.
  const canAddCopy = !work.isCustom || work.createdBy === uid;
  const availableCount = others.filter((c) => c.status.kind === 'available').length;

  return (
    <Page
      title={work.title}
      description={work.authors.length ? work.authors.join(', ') : undefined}
      back
      width="wide"
    >
      <div className="grid gap-8 md:grid-cols-[13rem_1fr] lg:gap-12">
        <aside className="flex flex-col gap-4 md:sticky md:top-8 md:self-start">
          <div className="flex gap-4 md:flex-col">
            <BookCover
              uri={work.coverUrl}
              title={work.title}
              size="lg"
              className="w-28 md:w-full"
            />
            <div className="flex flex-col justify-center gap-1.5">
              {work.firstPublishYear ? (
                <span className="text-sm text-muted-foreground">
                  First published {work.firstPublishYear}
                </span>
              ) : null}
              {reviews.average !== null ? (
                <a
                  href="#reviews"
                  className="flex flex-wrap items-center gap-1.5 rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <Stars value={reviews.average} size={14} />
                  <span className="text-sm font-medium">{reviews.average.toFixed(1)}</span>
                  <span className="text-sm text-muted-foreground">
                    · {reviews.count} {reviews.count === 1 ? 'review' : 'reviews'}
                  </span>
                </a>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 md:flex-col">
            {canAddCopy ? (
              <Button variant="outline" asChild>
                <Link to={`/add?workId=${encodeURIComponent(workId)}`}>
                  <BookPlus aria-hidden />
                  {mine.length ? 'Add another copy' : 'I own this'}
                </Link>
              </Button>
            ) : null}
            {showWishlist ? <WishlistButton workId={workId} title={work.title} /> : null}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-10">
          <Section
            title="Who has it"
            description={
              others.length
                ? `${availableCount} of ${others.length} available to borrow`
                : undefined
            }
          >
            {copiesLoading && !mine.length && !others.length ? (
              <RowSkeletons count={2} cover={false} />
            ) : mine.length || others.length ? (
              <CircleCopiesList
                mine={mine}
                others={others}
                nameOf={nameOf}
                myName={profile?.name ?? 'You'}
                onAsk={(c) =>
                  setAskTarget({
                    itemId: c.item.id,
                    title: c.item.title,
                    coverUrl: c.item.coverUrl,
                    ownerName: nameOf(c.item.ownerId),
                    ownerId: c.item.ownerId,
                  })
                }
              />
            ) : (
              <NoCopiesCard
                wishlisted={wish.wishlisted}
                onAddToWishlist={() => void wish.toggle()}
                saving={wish.saving}
              />
            )}
          </Section>

          <ReadingPanel uid={uid} workId={work.id} work={work} nameOf={nameOf} />

          {description ? (
            <Section title="About">
              <ExpandableText text={description} lines={6} moreHint="Shows the full description" />
            </Section>
          ) : null}

          <div id="reviews" className="scroll-mt-8">
            <ReviewList workId={work.id} reviews={reviews} />
          </div>
        </div>
      </div>
      <AskDialog target={askTarget} onOpenChange={(open) => !open && setAskTarget(null)} />
    </Page>
  );
}
