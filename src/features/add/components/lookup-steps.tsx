/**
 * What the app shows while an ISBN is looked up, source by source, so a slow lookup explains
 * itself: a step list (dialog), a slim meter (scan list rows) and the web-match card.
 */
import {
  Check,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  ExternalLink,
  Globe,
  PenLine,
  RotateCw,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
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
  if (status === 'checking') return <ActivityIndicator size="small" />;
  const icon =
    status === 'found'
      ? CircleCheck
      : status === 'missing'
        ? CircleMinus
        : status === 'failed'
          ? CircleAlert
          : Circle;
  return (
    <Icon
      as={icon}
      size={20}
      className={cn(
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
    <View accessibilityRole="list">
      {progress.steps.map((step, i) => {
        const last = i === progress.steps.length - 1;
        const dim = step.status === 'waiting' || step.status === 'skipped';
        const copy = STEP_COPY[step.source];
        return (
          <View
            key={step.source}
            className="flex-row gap-3"
            accessible
            accessibilityLabel={`${copy.name}: ${STATUS_WORD[step.status]}`}
          >
            <View className="w-6 items-center">
              <View className="h-6 items-center justify-center">
                <StepIcon status={step.status} />
              </View>
              {last ? null : (
                <View
                  className={cn(
                    'my-1 w-0.5 flex-1 rounded-full',
                    step.status === 'missing' || step.status === 'failed' ? 'bg-border' : 'bg-muted'
                  )}
                />
              )}
            </View>
            <View className={cn('flex-1 gap-0.5', last ? 'pb-0' : 'pb-4')}>
              <View className="min-h-6 flex-row items-center justify-between gap-2">
                <Text
                  className={cn(
                    'text-sm font-semibold',
                    dim && 'font-normal text-muted-foreground'
                  )}
                >
                  {copy.name}
                </Text>
                <Text
                  className={cn(
                    'text-xs text-muted-foreground',
                    step.status === 'found' && 'font-medium text-success',
                    step.status === 'failed' && 'font-medium text-warning',
                    step.status === 'checking' && 'font-medium text-foreground'
                  )}
                >
                  {STATUS_WORD[step.status]}
                </Text>
              </View>
              {step.status === 'checking' ? (
                <Text
                  className="text-xs leading-4 text-muted-foreground"
                  accessibilityLiveRegion="polite"
                >
                  {checkingHint(step, seconds)}
                </Text>
              ) : step.status === 'waiting' ? (
                <Text className="text-xs leading-4 text-muted-foreground/80">{copy.about}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** One slim segment per source, for a scan list row. */
export function LookupMeter({ progress }: { progress: LookupProgress }) {
  return (
    <View className="flex-row gap-1 pt-1" importantForAccessibility="no-hide-descendants">
      {progress.steps.map((s) => (
        <View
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
    </View>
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
  return {
    title: `${name}…`,
    detail: slow
      ? step.source === 'web'
        ? 'Still reading listings'
        : 'Slow to answer'
      : `Step ${index} of ${progress.steps.length}`,
  };
}

/** A Google search for the ISBN, so the user can check a web match themselves. */
export function googleSearchUrl(isbn: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(isbn)}`;
}

function SourceLink({ label, url, last }: { label: string; url: string; last: boolean }) {
  return (
    <Pressable
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
      accessibilityRole="link"
      accessibilityLabel={`Open ${label}`}
      hitSlop={6}
      className="flex-row items-center gap-0.5"
    >
      <Text className="text-xs font-medium text-primary underline">{label}</Text>
      {last ? (
        <Icon as={ExternalLink} size={11} className="text-primary" />
      ) : (
        <Text className="text-xs text-muted-foreground"> ·</Text>
      )}
    </Pressable>
  );
}

/**
 * "Seen on sapnaonline.com · ebay.com · Search Google", as links. Web search
 * doesn't always say which sites it used, so a Google search for the ISBN is
 * always offered as a way to check.
 */
export function WebSources({ suggestion, isbn }: { suggestion: WebSuggestion; isbn: string }) {
  const sites = suggestion.sources.map((s) => ({ label: s.title || siteName(s.url), url: s.url }));
  return (
    <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1">
      <Text className="text-xs text-muted-foreground">
        {sites.length ? 'Seen on' : 'Check it:'}
      </Text>
      {sites.map((s) => (
        <SourceLink key={s.url} label={s.label} url={s.url} last={false} />
      ))}
      <SourceLink label="Search Google" url={googleSearchUrl(isbn)} last />
    </View>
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
    <View className="gap-3 rounded-lg border border-border bg-card p-3">
      <View className="flex-row items-center gap-1.5">
        <Icon as={Globe} size={14} className="text-muted-foreground" />
        <Text className="text-xs font-medium text-muted-foreground">Found by web search</Text>
      </View>
      <View className="gap-0.5">
        <Text className="text-base font-semibold leading-5">{suggestion.title}</Text>
        {suggestion.authors.length ? (
          <Text className="text-sm text-muted-foreground">{suggestion.authors.join(', ')}</Text>
        ) : null}
        {meta ? <Text className="text-xs text-muted-foreground">{meta}</Text> : null}
      </View>
      <WebSources suggestion={suggestion} isbn={isbn} />
      {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
      <View className="flex-row flex-wrap gap-2">
        <Button size="sm" onPress={onConfirm} disabled={busy} className="flex-1">
          {busy ? (
            <ActivityIndicator size="small" />
          ) : (
            <Icon as={Check} size={14} className="text-primary-foreground" />
          )}
          <Text>Yes, that’s it</Text>
        </Button>
        <Button size="sm" variant="outline" onPress={onReject} disabled={busy} className="flex-1">
          <Text>No, type it in</Text>
        </Button>
      </View>
    </View>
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
  const title = !result
    ? 'Looking up this book'
    : result.kind === 'found'
      ? `Found in ${STEP_COPY[result.source].name}`
      : result.kind === 'suggested'
        ? 'Is this your book?'
        : result.kind === 'notFound'
          ? 'We couldn’t find this book'
          : 'Couldn’t finish the lookup';
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent className="gap-4 sm:max-w-md">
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
          <View className="gap-3">
            <Text className="text-sm leading-5 text-muted-foreground">
              {result.limited
                ? 'You’ve used today’s web searches, so we only checked the catalogues. Type in the title and author instead; it takes a minute.'
                : 'None of these list it, which is common for some Indian and reprint editions. Type in the title and author instead; it takes a minute.'}
            </Text>
            <Button onPress={onManual}>
              <Icon as={PenLine} size={16} className="text-primary-foreground" />
              <Text>Type it in</Text>
            </Button>
          </View>
        ) : result?.kind === 'error' ? (
          <View className="gap-3">
            <Text className="text-sm leading-5 text-muted-foreground">{result.message}</Text>
            <View className="flex-row gap-2">
              <Button variant="outline" onPress={onRetry} className="flex-1">
                <Icon as={RotateCw} size={16} />
                <Text>Try again</Text>
              </Button>
              <Button variant="outline" onPress={onManual} className="flex-1">
                <Icon as={PenLine} size={16} />
                <Text>Type it in</Text>
              </Button>
            </View>
          </View>
        ) : (
          <Button variant="ghost" onPress={onClose}>
            <Text>{result ? 'Close' : dismissLabel}</Text>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
