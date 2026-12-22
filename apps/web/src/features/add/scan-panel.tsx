import { formatIsbn, normaliseIsbn } from '@lendshelf/core/features/add/isbn';
import {
  summariseScanQueue,
  type ScanEntry,
  type ScanQueueState,
} from '@lendshelf/core/features/add/scan-queue';
import {
  BookX,
  Check,
  CircleAlert,
  CornerDownLeft,
  Globe,
  LoaderCircle,
  PenLine,
  RotateCw,
  ScanBarcode,
  X,
} from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';

import { BookCover } from '@/components/book-cover';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { BarcodeCamera, NoCameraNote, type ScanOutcome } from './barcode-camera';
import { LookupMeter, useLookupLine, WebSources } from './lookup-steps';

export interface ScanPanelProps {
  queue: ScanQueueState;
  ownedWorkIds: ReadonlySet<string>;
  /** Camera scanning works in this browser (`useCanScan`). */
  canScan: boolean;
  /** Camera runs only while the panel is visible. */
  active: boolean;
  onBarcode(data: string): ScanOutcome;
  onIsbn(isbn: string): ScanOutcome;
  onRetry(isbn: string): void;
  onRemove(isbn: string): void;
  onClear(): void;
  onManual(isbn: string): void;
  onReview(): void;
  /** "Yes, that's it" on a web search match. */
  onConfirmWeb(isbn: string): void;
  /** "Not this one" on a web search match. */
  onRejectWeb(isbn: string): void;
  /** Every step of a row's lookup. */
  onDetails(isbn: string): void;
}

/** Continuous scanning (or typed ISBNs) into a review queue; "Review" moves ready books on. */
export function ScanPanel({
  queue,
  ownedWorkIds,
  canScan,
  active,
  onBarcode,
  onIsbn,
  onRetry,
  onRemove,
  onClear,
  onManual,
  onReview,
  onConfirmWeb,
  onRejectWeb,
  onDetails,
}: ScanPanelProps) {
  const summary = summariseScanQueue(queue);
  let reviewLabel = 'Nothing to add yet';
  if (summary.ready)
    reviewLabel = `Review ${summary.ready} ${summary.ready === 1 ? 'book' : 'books'}`;
  else if (summary.resolving) reviewLabel = 'Looking up…';
  else if (summary.suggested) reviewLabel = 'Check the web match above';

  return (
    <div className="flex flex-col gap-4">
      {canScan ? <BarcodeCamera active={active} onBarcode={onBarcode} /> : <NoCameraNote />}
      <IsbnEntry onSubmit={onIsbn} prominent={!canScan} />

      {queue.entries.length ? (
        <section aria-labelledby="scanned-heading" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 id="scanned-heading" className="text-sm font-semibold">
              Scanned · {summary.total}
              {summary.resolving ? (
                <span className="font-normal text-muted-foreground">
                  {'  '}looking up {summary.resolving}…
                </span>
              ) : null}
            </h2>
            <Button variant="ghost" size="sm" onClick={onClear} className="text-muted-foreground">
              Clear
            </Button>
          </div>
          <ul className="flex flex-col gap-2">
            {queue.entries.map((e) => (
              <QueueRow
                key={e.isbn}
                entry={e}
                owned={!!e.candidate?.workId && ownedWorkIds.has(e.candidate.workId)}
                onRetry={() => onRetry(e.isbn)}
                onRemove={() => onRemove(e.isbn)}
                onManual={() => onManual(e.isbn)}
                onConfirmWeb={() => onConfirmWeb(e.isbn)}
                onRejectWeb={() => onRejectWeb(e.isbn)}
                onDetails={() => onDetails(e.isbn)}
              />
            ))}
          </ul>
          <div className="sticky bottom-20 z-10 mt-2 md:bottom-4">
            <Button
              size="lg"
              className="w-full shadow-md"
              disabled={!summary.ready}
              onClick={onReview}
            >
              {reviewLabel}
            </Button>
          </div>
        </section>
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <ScanBarcode aria-hidden className="size-5 text-muted-foreground" />
          <p className="max-w-xs text-sm leading-5 text-muted-foreground">
            {canScan
              ? 'Scan one book after another. They collect here so you can add them all at once.'
              : 'Each ISBN you enter collects here so you can add them all at once.'}
          </p>
        </div>
      )}
    </div>
  );
}

/** Type an ISBN into the queue; always works, with or without a camera. */
export function IsbnEntry({
  onSubmit,
  prominent,
}: {
  onSubmit(isbn: string): ScanOutcome;
  prominent: boolean;
}) {
  const id = useId();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const isbn = normaliseIsbn(value);
    if (!isbn) {
      setError(
        value.trim() ? 'That isn’t a valid ISBN. Check the digits.' : 'Type the 10 or 13 digits.'
      );
      return;
    }
    const outcome = onSubmit(isbn);
    if (outcome === 'duplicate') setError('Already in the list below.');
    else {
      setError(null);
      setValue('');
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-isbn`} className={prominent ? 'text-sm font-medium' : 'sr-only'}>
        ISBN
      </label>
      <div className="flex gap-2">
        <Input
          id={`${id}-isbn`}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder={prominent ? 'e.g. 978 0141 439518' : 'Or type an ISBN'}
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          className="flex-1"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <Button type="submit" variant={prominent ? 'default' : 'outline'}>
          <CornerDownLeft aria-hidden />
          Add
        </Button>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </form>
  );
}

function QueueRow({
  entry,
  owned,
  onRetry,
  onRemove,
  onManual,
  onConfirmWeb,
  onRejectWeb,
  onDetails,
}: {
  entry: ScanEntry;
  owned: boolean;
  onRetry(): void;
  onRemove(): void;
  onManual(): void;
  onConfirmWeb(): void;
  onRejectWeb(): void;
  onDetails(): void;
}) {
  const c = entry.candidate;
  const line = useLookupLine(entry.status === 'resolving' ? entry.progress : null);
  const web =
    entry.status === 'suggested' || entry.status === 'confirming' ? entry.suggestion : null;
  const checked = entry.progress?.steps.filter((s) => s.status === 'missing').length ?? 0;
  // Rows whose lookup is still running or didn't find the book open the step-by-step details.
  const detailed = entry.status !== 'ready' && !!entry.progress;

  const body = (
    <>
      {entry.status === 'ready' && c ? (
        <BookCover uri={c.coverUrl} title={c.title} size="xs" />
      ) : (
        <span className="flex aspect-[2/3] w-10 shrink-0 items-center justify-center rounded-md bg-muted">
          {entry.status === 'resolving' ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
          ) : web ? (
            <Globe aria-hidden className="size-4 text-muted-foreground" />
          ) : entry.status === 'notFound' ? (
            <BookX aria-hidden className="size-4 text-muted-foreground" />
          ) : (
            <CircleAlert aria-hidden className="size-4 text-destructive" />
          )}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {entry.status === 'ready' && c ? (
          <>
            <span className="line-clamp-2 text-sm font-semibold leading-4">{c.title}</span>
            <span className="truncate text-xs text-muted-foreground">
              {c.authors.join(', ') || formatIsbn(entry.isbn)}
            </span>
            {owned ? (
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                You already have a copy
              </span>
            ) : null}
          </>
        ) : web ? (
          <>
            <span className="line-clamp-2 text-sm font-semibold leading-4">{web.title}</span>
            <span className="truncate text-xs text-muted-foreground">
              {web.authors.join(', ') || formatIsbn(entry.isbn)}
            </span>
            <span className="truncate text-xs font-medium text-warning">
              Found by web search · is this it?
            </span>
          </>
        ) : entry.status === 'resolving' ? (
          <>
            <span aria-live="polite" className="text-sm font-medium">
              {line.title}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatIsbn(entry.isbn)}
              {line.detail ? ` · ${line.detail}` : ''}
            </span>
            {entry.progress ? <LookupMeter progress={entry.progress} /> : null}
          </>
        ) : entry.status === 'notFound' ? (
          <>
            <span className="text-sm font-medium">Not found</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {formatIsbn(entry.isbn)}
              {checked ? ` · checked ${checked} ${checked === 1 ? 'source' : 'sources'}` : ''}
            </span>
          </>
        ) : (
          <>
            <span className="text-sm font-medium">Couldn’t look this up</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {entry.error ?? formatIsbn(entry.isbn)}
            </span>
          </>
        )}
      </span>
    </>
  );

  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-card p-2">
      <div className="flex items-center gap-2">
        {detailed ? (
          <button
            type="button"
            onClick={onDetails}
            title="Shows each place we looked"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {body}
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
        )}

        {entry.status === 'notFound' ? (
          <Button size="sm" variant="outline" onClick={onManual}>
            <PenLine aria-hidden />
            Type it in
          </Button>
        ) : entry.status === 'error' ? (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RotateCw aria-hidden />
            Retry
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          className="size-9 rounded-full"
          onClick={onRemove}
          aria-label="Remove from list"
        >
          <X aria-hidden />
        </Button>
      </div>

      {web ? (
        <div className="flex flex-col gap-1.5 pl-[52px]">
          {entry.error ? (
            <p role="alert" className="text-xs text-destructive">
              {entry.error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={onConfirmWeb}
              disabled={entry.status === 'confirming'}
              className="flex-1"
            >
              {entry.status === 'confirming' ? (
                <LoaderCircle aria-hidden className="animate-spin" />
              ) : (
                <Check aria-hidden />
              )}
              Yes, that’s it
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={onRejectWeb}
              disabled={entry.status === 'confirming'}
              className="flex-1"
            >
              Not this one
            </Button>
          </div>
          <WebSources suggestion={web} isbn={entry.isbn} />
        </div>
      ) : null}
    </li>
  );
}
