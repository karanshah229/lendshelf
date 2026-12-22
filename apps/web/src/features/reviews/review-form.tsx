/**
 * The write-a-review form: stars, optional text with a character count, Post (or Save changes)
 * and, when editing, Delete review behind a confirmation. Saving and deleting are the page's.
 */
import {
  isRating,
  RATING_LABELS,
  validateReview,
} from '@lendshelf/core/features/reviews/review-logic';
import { cn } from '@lendshelf/core/lib/utils';
import { LIMITS, type Rating } from '@lendshelf/core/types/model';
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';

import { FieldError } from '@/components/states';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { StarPicker } from './stars';

export function ReviewForm({
  bookTitle,
  initialRating = 0,
  initialText = '',
  editing,
  onSave,
  onDelete,
}: {
  bookTitle: string;
  initialRating?: number;
  initialText?: string;
  /** I already reviewed this book: "Save changes" and Delete. */
  editing: boolean;
  /** Rejects to stay on the form (the page shows the error). */
  onSave(rating: Rating, text: string): Promise<void>;
  onDelete(): Promise<void>;
}) {
  const [rating, setRating] = useState<number>(isRating(initialRating) ? initialRating : 0);
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const ratingLabelId = useId();
  const textId = useId();
  const errorId = useId();
  const countId = useId();

  const error = rating ? validateReview(rating, text) : null;
  const remaining = LIMITS.reviewText - text.length;
  const canSave = isRating(rating) && !error && !busy;

  const save = async () => {
    if (!isRating(rating) || validateReview(rating, text) || busy) return;
    setBusy('save');
    try {
      await onSave(rating, text);
    } catch {
      // The page has said what went wrong; stay on the form.
    }
    setBusy(null);
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await onDelete();
    } catch {
      // As above.
    }
    setBusy(null);
  };

  return (
    <form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <fieldset className="flex flex-col items-center gap-2 py-2">
        <legend id={ratingLabelId} className="sr-only">
          Your rating
        </legend>
        <StarPicker
          value={rating}
          onChange={setRating}
          disabled={!!busy}
          labelledBy={ratingLabelId}
        />
        <p
          aria-live="polite"
          className={cn(
            'text-sm font-medium',
            rating ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {isRating(rating) ? RATING_LABELS[rating] : 'Choose a star to rate'}
        </p>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor={textId}>Your thoughts (optional)</Label>
        <Textarea
          id={textId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What did you like? Who would you recommend it to?"
          rows={8}
          maxLength={LIMITS.reviewText}
          disabled={!!busy}
          className="min-h-36"
          aria-invalid={!!error || undefined}
          aria-describedby={[countId, error ? errorId : null].filter(Boolean).join(' ')}
        />
        <div className="flex justify-between gap-4">
          <p id={countId} className="text-xs text-muted-foreground">
            Visible to you and people who have your number saved.
          </p>
          {remaining < 200 ? (
            <span
              className={cn(
                'text-xs tabular-nums',
                remaining < 0 ? 'text-destructive' : 'text-muted-foreground'
              )}
            >
              {remaining}
            </span>
          ) : null}
        </div>
        <FieldError id={errorId}>{error}</FieldError>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {editing ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="text-destructive" disabled={!!busy}>
                <Trash2 aria-hidden />
                {busy === 'delete' ? 'Deleting…' : 'Delete review'}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your review?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your rating and text for “{bookTitle}” will be removed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction destructive onClick={() => void remove()}>
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={!canSave}>
          {busy === 'save' ? 'Saving…' : editing ? 'Save changes' : 'Post review'}
        </Button>
      </div>
    </form>
  );
}
