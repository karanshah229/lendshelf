/**
 * What the app shows while an ISBN is looked up, source by source, so a slow lookup explains
 * itself: a step list (dialog), a slim meter (scan list rows) and the web-match card.
 */
import { formatIsbn } from '@lendshelf/core/features/add/isbn';
import {
  currentStep,
  siteName,
  SLOW_AFTER_S,
  STEP_COPY,
  type LookupProgress,
  type LookupStep,
} from '@lendshelf/core/features/add/lookup';
import type { WebSuggestion } from '@lendshelf/core/lib/api';
import { cn } from '@lendshelf/core/lib/utils';
import {
  Check,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  ExternalLink,
  Globe,
  LoaderCircle,
  PenLine,
  RotateCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** Seconds since `since`, ticking once a second while `active`. */
function useSecondsSince(since: number, active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active, since]);
  return Math.max(0, Math.floor((now - since) / 1000));
}

/** The line under a step that is being checked: what it is, or why it's slow. */
export function checkingHint(step: LookupStep, seconds: number): string {
  const slow = seconds >= SLOW_AFTER_S[step.source];
  if (step.source === 'web') {
    return slow
      ? 'Still reading listings. Some books take a little longer.'
      : 'Reading bookshop and publisher listings. Usually a few seconds.';
  }
  return slow ? `${STEP_COPY[step.source].name} is slow to answer…` : STEP_COPY[step.source].about;
}

const STATUS_WORD: Record<LookupStep['status'], string> = {
  waiting: 'Next',
  checking: 'Checking…',
  missing: 'Not listed',
  found: 'Found',
  failed: 'Didn’t answer',
  skipped: 'Not needed',
};

function StepIcon({ status }: { status: LookupStep['status'] }) {
  if (status === 'checking') {
    return <LoaderCircle aria-hidden className="size-5 animate-spin text-foreground" />;
  }
  const Icon =
    status === 'found'
      ? CircleCheck
      : status === 'missing'
        ? CircleMinus
        : status === 'failed'
          ? CircleAlert
          : Circle;
  return (
    <Icon
      aria-hidden
      className={cn(
        'size-5',
        status === 'found' && 'text-success',
        status === 'failed' && 'text-warning',
        status === 'missing' && 'text-muted-foreground',
        (status === 'waiting' || status === 'skipped') && 'text-muted-foreground/50'
      )}
    />
  );
}

/** Vertical list of the sources: done, being checked, still to come. */
export function LookupStepList({ progress }: { progress: LookupProgress }) {
  const active = currentStep(progress);
  const seconds = useSecondsSince(progress.stepStartedAt, !!active);
  return (
    <ol className="flex flex-col">
      {progress.steps.map((step, i) => {
        const last = i === progress.steps.length - 1;
        const dim = step.status === 'waiting' || step.status === 'skipped';
        const copy = STEP_COPY[step.source];
        return (
          <li key={step.source} className="flex gap-3">
            <div aria-hidden className="flex w-6 flex-col items-center">
              <span className="flex h-6 items-center justify-center">
                <StepIcon status={step.status} />
              </span>
              {last ? null : (
                <span
                  className={cn(
                    'my-1 w-0.5 flex-1 rounded-full',
                    step.status === 'missing' || step.status === 'failed' ? 'bg-border' : 'bg-muted'
                  )}
                />
              )}
            </div>
            <div className={cn('flex flex-1 flex-col gap-0.5', last ? 'pb-0' : 'pb-4')}>
              <div className="flex min-h-6 items-center justify-between gap-2">
                <span
                  className={cn(
                    'text-sm font-semibold',
                    dim && 'font-normal text-muted-foreground'
                  )}
                >
                  {copy.name}
                </span>
                <span
                  className={cn(
                    'text-xs text-muted-foreground',
                    step.status === 'found' && 'font-medium text-success',
                    step.status === 'failed' && 'font-medium text-warning',
                    step.status === 'checking' && 'font-medium text-foreground'
                  )}
                >
                  {STATUS_WORD[step.status]}
                </span>
              </div>
              {step.status === 'checking' ? (
                <p aria-live="polite" className="text-xs leading-4 text-muted-foreground">
                  {checkingHint(step, seconds)}
                </p>
              ) : step.status === 'waiting' ? (
                <p className="text-xs leading-4 text-muted-foreground/80">{copy.about}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** One slim segment per source, for a scan list row. */
export function LookupMeter({ progress }: { progress: LookupProgress }) {
  return (
    <span aria-hidden className="flex gap-1 pt-1">
      {progress.steps.map((s) => (
        <span
          key={s.source}
          className={cn(
            'h-1 flex-1 rounded-full',
            s.status === 'checking'
              ? 'bg-primary'
              : s.status === 'found'
                ? 'bg-success'
                : s.status === 'failed'
                  ? 'bg-warning'
                  : s.status === 'missing'
                    ? 'bg-muted-foreground/40'
                    : 'bg-muted'
          )}
        />
      ))}
    </span>
  );
}

/** Row text while a lookup runs: "Checking Open Library…" and "Step 2 of 4". */
export function useLookupLine(progress: LookupProgress | null): { title: string; detail: string } {
  const step = progress ? currentStep(progress) : null;
  const seconds = useSecondsSince(progress?.stepStartedAt ?? 0, !!step);
  if (!progress || !step) return { title: 'Looking up…', detail: '' };
  const index = progress.steps.indexOf(step) + 1;
  const name =
    step.source === 'web' ? 'Searching the web' : `Checking ${STEP_COPY[step.source].name}`;
  const slow = seconds >= SLOW_AFTER_S[step.source];
  let detail = `Step ${index} of ${progress.steps.length}`;
  if (slow) detail = step.source === 'web' ? 'Still reading listings' : 'Slow to answer';
  return { title: `${name}…`, detail };
}

/** A Google search for the ISBN, so the user can check a web match themselves. */
export function googleSearchUrl(isbn: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(isbn)}`;
}

function SourceLink({ label, url, last }: { label: string; url: string; last: boolean }) {
  return (
    <span className="inline-flex items-center">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-0.5 rounded-sm text-xs font-medium text-primary underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {label}
        {last ? <ExternalLink aria-hidden className="size-3" /> : null}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      {last ? null : <span className="text-xs text-muted-foreground">&nbsp;·</span>}
    </span>
  );
}

/**
 * "Seen on sapnaonline.com · ebay.com · Search Google", as links. Web search doesn't always say
 * which sites it used, so a Google search for the ISBN is always offered as a way to check.
 */
export function WebSources({ suggestion, isbn }: { suggestion: WebSuggestion; isbn: string }) {
  const sites = suggestion.sources.map((s) => ({ label: s.title || siteName(s.url), url: s.url }));
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <span className="text-xs text-muted-foreground">
        {sites.length ? 'Seen on' : 'Check it:'}
      </span>
      {sites.map((s) => (
        <SourceLink key={s.url} label={s.label} url={s.url} last={false} />
      ))}
      <SourceLink label="Search Google" url={googleSearchUrl(isbn)} last />
    </div>
  );
}

/** The web match with its sources and the yes/no the user must give before it's added. */
export function WebMatchCard({
  suggestion,
  isbn,
  busy,
  error,
  onConfirm,
  onReject,
}: {
  suggestion: WebSuggestion;
  isbn: string;
  busy: boolean;
  error?: string | null;
  onConfirm(): void;
  onReject(): void;
}) {
  const meta = [suggestion.publisher, suggestion.year ? String(suggestion.year) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Globe aria-hidden className="size-3.5" />
        Found by web search
      </p>
      <div className="flex flex-col gap-0.5">
        <p className="text-base font-semibold leading-5">{suggestion.title}</p>
        {suggestion.authors.length ? (
          <p className="text-sm text-muted-foreground">{suggestion.authors.join(', ')}</p>
        ) : null}
        {meta ? <p className="text-xs text-muted-foreground">{meta}</p> : null}
      </div>
      <WebSources suggestion={suggestion} isbn={isbn} />
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onConfirm} disabled={busy} className="flex-1">
          {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
          Yes, that’s it
        </Button>
        <Button size="sm" variant="outline" onClick={onReject} disabled={busy} className="flex-1">
          No, type it in
        </Button>
      </div>
    </div>
  );
}

export interface LookupDialogProps {
  isbn: string | null;
  progress: LookupProgress | null;
  open: boolean;
  confirming?: boolean;
  confirmError?: string | null;
  onClose(): void;
  onConfirm(): void;
  onManual(): void;
  onRetry(): void;
  /** Label of the button that closes a running lookup: "Cancel" stops it, "Close" doesn't. */
  dismissLabel?: string;
}

/** Every step of one lookup, with what to do once it ends. */
export function LookupDialog({
  isbn,
  progress,
  open,
  confirming = false,
  confirmError,
  onClose,
  onConfirm,
  onManual,
  onRetry,
  dismissLabel = 'Cancel',
}: LookupDialogProps) {
  const result = progress?.result ?? null;
  let title = 'Looking up this book';
  if (result?.kind === 'found') title = `Found in ${STEP_COPY[result.source].name}`;
  else if (result?.kind === 'suggested') title = 'Is this your book?';
  else if (result?.kind === 'notFound') title = 'We couldn’t find this book';
  else if (result?.kind === 'error') title = 'Couldn’t finish the lookup';
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {isbn ? `ISBN ${formatIsbn(isbn)}` : ''}
            {!result ? '. We check each source in turn and stop at the first match.' : ''}
          </DialogDescription>
        </DialogHeader>

        {progress ? <LookupStepList progress={progress} /> : null}

        {result?.kind === 'suggested' ? (
          <WebMatchCard
            suggestion={result.suggestion}
            isbn={isbn ?? ''}
            busy={confirming}
            error={confirmError}
            onConfirm={onConfirm}
            onReject={onManual}
          />
        ) : result?.kind === 'notFound' ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-5 text-muted-foreground">
              {result.limited
                ? 'You’ve used today’s web searches, so we only checked the catalogues. Type in the title and author instead; it takes a minute.'
                : 'None of these list it, which is common for some Indian and reprint editions. Type in the title and author instead; it takes a minute.'}
            </p>
            <Button onClick={onManual}>
              <PenLine aria-hidden />
              Type it in
            </Button>
          </div>
        ) : result?.kind === 'error' ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-5 text-muted-foreground">{result.message}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onRetry} className="flex-1">
                <RotateCw aria-hidden />
                Try again
              </Button>
              <Button variant="outline" onClick={onManual} className="flex-1">
                <PenLine aria-hidden />
                Type it in
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" onClick={onClose}>
            {result ? 'Close' : dismissLabel}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
