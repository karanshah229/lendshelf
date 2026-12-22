import { isRating } from '@lendshelf/core/features/reviews/review-logic';
import { deleteReview, saveReview } from '@lendshelf/core/features/shared/mutations';
import { useMyProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useVisibleReviews } from '@lendshelf/core/hooks/use-reviews';
import { useWork } from '@lendshelf/core/hooks/use-work';
import type { Rating } from '@lendshelf/core/types/model';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Page } from '@/components/page';
import { EmptyState } from '@/components/states';
import { Skeleton } from '@/components/ui/misc';
import { toast, toastError } from '@/lib/toast';
import { ReviewForm } from '@/features/reviews/review-form';

/**
 * Write, edit or delete my review of a Book. `?rating=1–5` (from the Loan page's "How was it?"
 * stars) wins over a saved rating.
 */
export default function ReviewPage() {
  const { workId = '' } = useParams();
  const [params] = useSearchParams();
  const presetRating = Number(params.get('rating'));
  const navigate = useNavigate();
  const uid = useUid();
  const { profile } = useMyProfile();
  const { work, loading: workLoading } = useWork(workId);
  const { myReview, loading: reviewsLoading } = useVisibleReviews(workId);
  const editing = !!myReview;
  // Filled once from my saved review when it first loads (set while rendering, not in an
  // effect), so a later refresh never wipes what I'm typing.
  const [initial, setInitial] = useState<{ rating: number; text: string } | null>(null);
  if (!initial && !reviewsLoading) {
    setInitial({
      rating: isRating(presetRating) ? presetRating : (myReview?.rating ?? 0),
      text: myReview?.text ?? '',
    });
  }

  const close = () => {
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate(`/book/${workId}`, { replace: true });
  };

  const save = async (rating: Rating, text: string) => {
    try {
      await saveReview({
        workId,
        uid,
        authorName: profile?.name ?? 'Reader',
        rating,
        text,
        exists: editing,
      });
    } catch (e) {
      toastError(e, 'Couldn’t save your review.');
      throw e;
    }
    toast.success(editing ? 'Review updated' : 'Review posted', {
      description: 'People who have your number saved can see it.',
    });
    close();
  };

  const remove = async () => {
    try {
      await deleteReview(workId, uid);
    } catch (e) {
      toastError(e);
      throw e;
    }
    toast.success('Review deleted');
    close();
  };

  const loading = workLoading || !initial;

  return (
    <Page title={editing ? 'Edit your review' : 'Write a review'} back width="narrow">
      {loading ? (
        <div role="status" aria-label="Loading" className="flex flex-col items-center gap-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : !work || !initial ? (
        <EmptyState icon={Star} title="Book not found" />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <BookCover uri={work.coverUrl} title={work.title} size="xs" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="line-clamp-2 font-semibold">{work.title}</span>
              {work.authors.length ? (
                <span className="truncate text-xs text-muted-foreground">
                  {work.authors.join(', ')}
                </span>
              ) : null}
            </div>
          </div>
          <ReviewForm
            bookTitle={work.title}
            initialRating={initial.rating}
            initialText={initial.text}
            editing={editing}
            onSave={save}
            onDelete={remove}
          />
        </div>
      )}
    </Page>
  );
}
