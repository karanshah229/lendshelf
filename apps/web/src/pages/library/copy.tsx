import { deriveCopyState, openBorrowLoanFor } from '@lendshelf/core/features/copy/copy-actions';
import { editionSummary } from '@lendshelf/core/features/copy/edition';
import { useNameOf } from '@lendshelf/core/features/shared/hooks';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useItem, useMyItems } from '@lendshelf/core/hooks/use-items';
import { useLinkMap } from '@lendshelf/core/hooks/use-links';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useVisibleReviews } from '@lendshelf/core/hooks/use-reviews';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { BookCopy, ChevronRight, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Page } from '@/components/page';
import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import {
  DeleteCopySection,
  EditionCard,
  OwnerStatusCard,
  SharingCard,
} from '@/features/copy/owner-panel';
import { StatusBadge } from '@/components/status-badge';
import { BorrowedLoanFallback, ViewerPanel } from '@/features/copy/viewer-panel';
import { WishlistButton } from '@/features/wishlist/wishlist-button';

const bookPath = (workId: string) => `/book/${encodeURIComponent(workId)}`;

/** Copy page (SPEC §6): one person's physical copy of a Book. Two columns on wide screens. */
export default function CopyPage() {
  const { itemId = '' } = useParams<{ itemId: string }>();
  const uid = useUid();
  const { item, loading: itemLoading } = useItem(itemId);
  const { asBorrower, loading: loansLoading } = useMyLoans();
  // Not readable or gone, but I have it: show it from the loan (DECISIONS #30).
  const fallbackLoan = useMemo(
    () => (item ? null : openBorrowLoanFor(itemId, asBorrower)),
    [item, itemId, asBorrower]
  );
  const loading = itemLoading || (!item && loansLoading);
  // Remember the book while the copy is readable, for the "isn't shared any more" fallback.
  const [seenWorkId, setSeenWorkId] = useState<string | null>(null);
  if (item && item.workId !== seenWorkId) setSeenWorkId(item.workId);
  const { isWatchingBack } = useWatches();
  const linkMap = useLinkMap();
  const nameOf = useNameOf();
  const reviews = useVisibleReviews(item?.workId);

  const ownerPhone = item ? (linkMap.get(item.ownerId)?.ownerPhone ?? null) : null;
  const state = useMemo(
    () =>
      item
        ? deriveCopyState({
            item,
            uid,
            myBorrowerLoans: asBorrower,
            watchingBack: isWatchingBack(item.id),
            hasOwnerPhone: !!ownerPhone,
          })
        : null,
    [item, uid, asBorrower, isWatchingBack, ownerPhone]
  );
  const isMine = state?.role === 'owner';
  const edition = item ? editionSummary(item) : null;
  // The Book's wishlist heart, as on the Book page: not on my own copy, nor when I own one.
  const { items: myItems, loading: myItemsLoading } = useMyItems();
  const showWishlist =
    !!item && !isMine && !myItemsLoading && !myItems.some((i) => i.workId === item.workId);
  let ownerName = '';
  if (item) ownerName = isMine ? 'You' : nameOf(item.ownerId);
  else if (fallbackLoan)
    ownerName = linkMap.get(fallbackLoan.ownerId)?.displayName ?? fallbackLoan.ownerName;

  const title = item?.title ?? fallbackLoan?.title ?? (loading ? 'Book' : 'Not shared any more');

  return (
    <Page
      title={title}
      back
      actions={
        showWishlist && item ? <WishlistButton workId={item.workId} title={item.title} /> : null
      }
    >
      {loading ? (
        <CopySkeleton />
      ) : !item && fallbackLoan ? (
        <BorrowedLoanFallback
          loan={fallbackLoan}
          ownerName={ownerName}
          ownerPhone={
            linkMap.get(fallbackLoan.ownerId)?.ownerPhone ?? (fallbackLoan.ownerPhone || null)
          }
        />
      ) : !item || !state ? (
        // E3: the owner hid or removed the copy (often while I'm on it). Send me to the Book
        // page for other copies when I know which book it was.
        <EmptyState
          icon={BookCopy}
          title="This book isn’t shared any more"
          description="The owner may have hidden or removed it."
          action={
            seenWorkId ? (
              <Button asChild>
                <Link to={bookPath(seenWorkId)} replace>
                  See who else has it
                </Link>
              </Button>
            ) : (
              <Button variant="outline" asChild>
                <Link to="/">Go to Home</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-start md:gap-10">
          <div className="flex flex-col gap-6">
            <div className="flex gap-4">
              <BookCover
                uri={item.coverUrl}
                title={item.title}
                size="lg"
                className="w-28 sm:w-36"
              />
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                {item.authors.length ? (
                  <p className="text-base text-muted-foreground">{item.authors.join(', ')}</p>
                ) : null}
                {/* A friend's copy: its edition with the book's details (the owner has the
                    editable Edition card below). */}
                {!isMine && edition ? (
                  <p className="text-sm text-muted-foreground">
                    <span className="sr-only">Edition: </span>
                    {edition}
                  </p>
                ) : null}
                {reviews.average !== null ? (
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Star aria-hidden className="size-3.5 fill-amber-400 text-amber-400" />
                    <span>
                      {reviews.average.toFixed(1)}
                      <span className="sr-only"> out of 5</span> · {reviews.count}{' '}
                      {reviews.count === 1 ? 'review' : 'reviews'}
                    </span>
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <StatusBadge status={state.status} owner={isMine} />
                  <Link
                    to={bookPath(item.workId)}
                    className="inline-flex items-center rounded-sm text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    Book details
                    <ChevronRight aria-hidden className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
            {isMine ? <EditionCard item={item} /> : null}
          </div>

          <div className="flex flex-col gap-6">
            {state.role === 'owner' ? (
              <>
                <OwnerStatusCard item={item} state={state} />
                <SharingCard item={item} />
                <DeleteCopySection item={item} state={state} />
              </>
            ) : (
              <ViewerPanel
                item={item}
                state={state}
                uid={uid}
                ownerName={ownerName}
                ownerPhone={ownerPhone}
              />
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

function CopySkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="grid gap-6 md:grid-cols-[1fr_22rem] md:gap-10"
    >
      <div className="flex gap-4">
        <Skeleton className="aspect-[2/3] w-28 shrink-0 sm:w-36" />
        <div className="flex flex-1 flex-col justify-center gap-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-5 w-24" />
        </div>
      </div>
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}
