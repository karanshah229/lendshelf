/**
 * Reviews of a Book that I can see (mine and people I have saved), with the on-device average
 * and how the ratings spread. Used by the Book page (and the Copy page, if it wants it).
 */
import { ratingDistribution } from '@lendshelf/core/features/reviews/review-logic';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useLinkMap } from '@lendshelf/core/hooks/use-links';
import type { VisibleReviews } from '@lendshelf/core/hooks/use-reviews';
import { timeAgo } from '@lendshelf/core/lib/dates';
import type { Review, WithId } from '@lendshelf/core/types/model';
import { MessageSquareText, PenLine } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { PersonAvatar } from '@/components/person-avatar';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';

import { ExpandableText } from './expandable-text';
import { Stars } from './stars';

function ReviewCard({
  review,
  name,
  isMine,
}: {
  review: WithId<Review>;
  name: string;
  isMine: boolean;
}) {
  return (
    <article className="flex flex-col gap-2 p-4">
      <header className="flex items-center gap-3">
        <PersonAvatar name={name} size="sm" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{isMine ? 'You' : name}</span>
          <span className="flex items-center gap-2">
            <Stars value={review.rating} size={12} />
            {review.updatedAt ? (
              <span className="text-xs text-muted-foreground">{timeAgo(review.updatedAt)}</span>
            ) : null}
          </span>
        </div>
      </header>
      {review.text ? (
        <ExpandableText text={review.text} lines={6} moreHint="Shows the whole review" />
      ) : null}
    </article>
  );
}

export function ReviewList({ workId, reviews }: { workId: string; reviews: VisibleReviews }) {
  const uid = useUid();
  const linkMap = useLinkMap();
  const { average, count, myReview, loading } = reviews;

  // My review first, then newest.
  const ordered = useMemo(
    () => [
      ...reviews.reviews.filter((r) => r.authorId === uid),
      ...reviews.reviews.filter((r) => r.authorId !== uid),
    ],
    [reviews.reviews, uid]
  );
  const distribution = useMemo(() => ratingDistribution(reviews.reviews), [reviews.reviews]);
  const maxBucket = Math.max(1, ...distribution);
  const editor = `/review/${workId}`;

  return (
    <Section
      title="Reviews"
      description="From you and people you have saved"
      action={
        <Button variant="ghost" size="sm" asChild>
          <Link to={editor}>
            <PenLine aria-hidden />
            {myReview ? 'Edit your review' : 'Write a review'}
          </Link>
        </Button>
      }
    >
      {loading && !count ? (
        <Card role="status" aria-label="Loading reviews" className="gap-3">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </Card>
      ) : count === 0 ? (
        <Card className="items-center gap-3 px-6 py-8 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-muted">
            <MessageSquareText className="size-5 text-muted-foreground" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <p className="font-semibold">No reviews in your circle yet</p>
            <p className="text-sm text-muted-foreground">
              Read it? Tell your friends what you thought.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to={editor}>Write the first review</Link>
          </Button>
        </Card>
      ) : (
        <Card className="gap-0 p-0">
          <div className="flex items-center gap-5 p-4">
            <div className="flex flex-col items-center gap-1">
              <span className="text-4xl font-bold tracking-tight">{average?.toFixed(1)}</span>
              <Stars value={average ?? 0} size={14} />
              <span className="text-xs text-muted-foreground">
                {count} {count === 1 ? 'review' : 'reviews'}
              </span>
            </div>
            <ul className="flex flex-1 flex-col gap-1">
              {[5, 4, 3, 2, 1].map((star) => {
                const n = distribution[star - 1] ?? 0;
                return (
                  // The bars show counts as lengths: each row is also said in words.
                  <li key={star} className="flex items-center gap-2">
                    <span className="sr-only">
                      {`${star} ${star === 1 ? 'star' : 'stars'}: ${n} ${n === 1 ? 'review' : 'reviews'}`}
                    </span>
                    <span aria-hidden className="w-3 text-xs text-muted-foreground">
                      {star}
                    </span>
                    <span
                      aria-hidden
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                    >
                      <span
                        className="block h-full rounded-full bg-amber-600 dark:bg-amber-500"
                        style={{ width: `${(n / maxBucket) * 100}%` }}
                      />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          {ordered.map((r) => (
            <div key={r.id} className="border-t">
              <ReviewCard
                review={r}
                isMine={r.authorId === uid}
                name={linkMap.get(r.authorId)?.displayName ?? r.authorName}
              />
            </div>
          ))}
        </Card>
      )}
    </Section>
  );
}
