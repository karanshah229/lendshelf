/**
 * "Not in your circle" on Browse search: Open Library catalogue results. Open the Book
 * (resolveBook → /book/:workId) or add it to the wishlist with the heart.
 */
import type { CatalogueResult } from '@lendshelf/core/features/discover/catalogue';
import { useCatalogueSearch } from '@lendshelf/core/features/discover/use-catalogue-search';
import { setWishlisted } from '@lendshelf/core/features/shared/mutations';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { api } from '@lendshelf/core/lib/api';
import { errorCode } from '@lendshelf/core/lib/errors';
import { bookKey } from '@lendshelf/core/lib/search';
import { cn } from '@lendshelf/core/lib/utils';
import { ChevronRight, Heart, RotateCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Section } from '@/components/section';
import { RowSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/misc';

import { toast, toastError } from '@/lib/toast';

function resolveError(e: unknown) {
  if (errorCode(e) === 'not-found') toast.error('Couldn’t find that book in the catalogue.');
  else toastError(e, 'Couldn’t open that book. Please try again.');
}

function CatalogueRow({
  result,
  uid,
  wishlisted,
}: {
  result: CatalogueResult;
  uid: string;
  wishlisted: boolean;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<'open' | 'wish' | null>(null);

  const open = async () => {
    setBusy('open');
    try {
      const res = await api.resolveBook({ olWorkKey: result.olWorkKey });
      void navigate(`/book/${res.workId}`);
    } catch (e) {
      resolveError(e);
    } finally {
      setBusy(null);
    }
  };

  const toggleWish = async () => {
    setBusy('wish');
    try {
      if (wishlisted) {
        await setWishlisted(uid, { workId: result.workId, title: result.title }, false);
        toast.success('Removed from your wishlist');
      } else {
        // Make sure the Book exists so contacts adding it later trigger the notification.
        const res = await api.resolveBook({ olWorkKey: result.olWorkKey });
        await setWishlisted(uid, { workId: res.workId, title: res.work.title }, true);
        toast.success('Added to your wishlist', {
          description: 'We’ll let you know when someone you know adds it.',
        });
      }
    } catch (e) {
      resolveError(e);
    } finally {
      setBusy(null);
    }
  };

  const meta = [result.authors.join(', '), result.firstPublishYear].filter(Boolean).join(' · ');

  return (
    <div className="flex items-center gap-1 pr-2">
      <button
        type="button"
        onClick={() => void open()}
        disabled={!!busy}
        aria-label={`Open ${result.title}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-70"
      >
        <BookCover uri={result.coverUrl} title={result.title} size="sm" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="line-clamp-2 font-semibold leading-5">{result.title}</span>
          {meta ? <span className="truncate text-sm text-muted-foreground">{meta}</span> : null}
        </span>
        {busy === 'open' ? (
          <Spinner label="Opening" />
        ) : (
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full"
        onClick={() => void toggleWish()}
        disabled={!!busy}
        aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        aria-pressed={wishlisted}
      >
        {busy === 'wish' ? (
          <Spinner />
        ) : (
          <Heart
            aria-hidden
            className={cn(wishlisted ? 'text-rose-500' : 'text-muted-foreground')}
            fill={wishlisted ? 'currentColor' : 'transparent'}
          />
        )}
      </Button>
    </div>
  );
}

export function CatalogueResults({
  query,
  exclude,
}: {
  query: string;
  /** Books already shown under In your circle (by work id, or same title and first author). */
  exclude?: { workIds: ReadonlySet<string>; keys: ReadonlySet<string> };
}) {
  const { state, retry } = useCatalogueSearch(query, true);
  const uid = useUid();
  const { isWishlisted } = useWatches();
  const found = state.status === 'done' ? state.results : null;
  const results = useMemo(
    () =>
      found?.filter(
        (r) =>
          !exclude ||
          (!exclude.workIds.has(r.workId) && !exclude.keys.has(bookKey(r.title, r.authors)))
      ) ?? [],
    [found, exclude]
  );

  return (
    <Section
      title="Not in your circle"
      description="Use the heart to add one to your wishlist. We’ll tell you when a friend has it."
    >
      {state.status === 'idle' ? (
        <p className="text-sm text-muted-foreground">Type a little more to search.</p>
      ) : state.status === 'loading' ? (
        <RowSkeletons count={3} />
      ) : state.status === 'error' ? (
        <Card className="items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn’t reach the Open Library catalogue.
          </p>
          <Button variant="outline" size="sm" onClick={retry}>
            <RotateCw aria-hidden />
            Try again
          </Button>
        </Card>
      ) : results.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {state.results.length
            ? 'No other books found.'
            : `No books found for “${query.trim()}”. Check the spelling or try the author’s name.`}
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {results.map((r) => (
            <li key={r.olWorkKey} className="p-1">
              <CatalogueRow result={r} uid={uid} wishlisted={isWishlisted(r.workId)} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
