import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { BookX, PenLine, ScanBarcode, Search } from 'lucide-react-native';
import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AddedStep } from '@/features/add/components/added-step';
import type { ScanOutcome } from '@/features/add/components/barcode-camera';
import { ConfirmStep, type SavedResult } from '@/features/add/components/confirm-step';
import { LookupDialog } from '@/features/add/components/lookup-steps';
import { ManualPanel, type ManualPrefill } from '@/features/add/components/manual-panel';
import { ScanPanel } from '@/features/add/components/scan-panel';
import { SearchPanel } from '@/features/add/components/search-panel';
import { WishlistPrompt } from '@/features/add/components/wishlist-prompt';
import { readBarcode } from '@lendshelf/core/features/add/isbn';
import { discardCopy, leaveDecision } from '@lendshelf/core/features/add/leave';
import { runIsbnLookup, type LookupProgress } from '@lendshelf/core/features/add/lookup';
import type { OlSearchResult } from '@lendshelf/core/features/add/open-library';
import {
  initialScanQueue,
  scanQueueReducer,
  summariseScanQueue,
} from '@lendshelf/core/features/add/scan-queue';
import {
  candidateFromResolved,
  parseAddMode,
  type AddCandidate,
  type AddMode,
} from '@lendshelf/core/features/add/types';
import { wishlistMatches, type WishlistMatch } from '@lendshelf/core/features/add/wishlist-prompt';
import {
  SegmentedControl,
  type SegmentOption,
} from '@/features/library/components/segmented-control';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { useWork } from '@lendshelf/core/hooks/use-work';
import { api } from '@lendshelf/core/lib/api';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { toastError } from '@/lib/toast';
import { cn } from '@lendshelf/core/lib/utils';
import type { Work, WithId } from '@lendshelf/core/types/model';

type Origin = AddMode | 'work';

type Step =
  | { kind: 'pick' }
  | { kind: 'work' }
  | { kind: 'confirm'; candidates: AddCandidate[]; origin: Origin }
  | { kind: 'done'; result: SavedResult; origin: Origin };

const MODES: readonly SegmentOption<AddMode>[] = [
  { value: 'search', label: 'Search', icon: Search },
  { value: 'scan', label: 'Scan', icon: ScanBarcode },
  { value: 'manual', label: 'Type it in', icon: PenLine },
];

const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

const close = () => (router.canGoBack() ? router.back() : router.replace('/my-books'));

/**
 * Add books: Search (Open Library) · Scan (continuous ISBN with a review queue) · Type it in,
 * then confirm collection, visibility, format and language.
 * Params: `mode`, `workId` (add a copy of a known Book, from "I own this"), `shelfId`.
 */
export default function AddScreen() {
  const uid = useUid();
  const params = useLocalSearchParams<{ mode?: string; workId?: string; shelfId?: string }>();
  const workIdParam = param(params.workId);
  const preferredShelfId = param(params.shelfId) ?? null;

  const [mode, setMode] = useState<AddMode>(
    parseAddMode(param(params.mode)) ?? (Platform.OS === 'web' ? 'search' : 'scan')
  );
  const [step, setStep] = useState<Step>(workIdParam ? { kind: 'work' } : { kind: 'pick' });
  /** "Type it in" has unsaved text. */
  const [manualDraft, setManualDraft] = useState(false);
  const onManualDraft = useCallback((has: boolean) => setManualDraft(has), []);
  /** The discard confirm, holding the blocked navigation to replay on "Discard". */
  const [confirmLeave, setConfirmLeave] = useState<{
    queued: number;
    typed: boolean;
    repeat(): void;
  } | null>(null);
  /** Set on "Discard" so the replayed navigation isn't blocked again. */
  const [leaving, setLeaving] = useState(false);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);
  const [manual, setManual] = useState<{ key: number; prefill: ManualPrefill }>({
    key: 0,
    prefill: {},
  });

  const { items } = useMyItems();
  const ownedWorkIds = useMemo(() => new Set(items.map((i) => i.workId)), [items]);
  const { wishlist } = useWatches();
  /** "Remove Dune from your wishlist?" after adding a wishlisted Book (E11). */
  const [wishlistPrompt, setWishlistPrompt] = useState<{
    open: boolean;
    matches: WishlistMatch[];
  }>({ open: false, matches: [] });

  // ---------- Scan queue ----------
  const [queue, dispatch] = useReducer(scanQueueReducer, initialScanQueue);
  const queued = useRef(new Set<string>());

  const lookup = async (isbn: string) => {
    const { result } = await runIsbnLookup(isbn, { lookup: api.lookupBook }, (progress) =>
      dispatch({ type: 'progress', isbn, progress })
    );
    if (!result) return;
    if (result.kind === 'found') dispatch({ type: 'resolved', isbn, candidate: result.candidate });
    else if (result.kind === 'suggested')
      dispatch({ type: 'suggested', isbn, suggestion: result.suggestion });
    else if (result.kind === 'notFound')
      dispatch({ type: 'notFound', isbn, limited: result.limited });
    else dispatch({ type: 'failed', isbn, error: result.message });
  };

  /** "Yes, that's it" on a web match: it becomes a Book, ready to review. */
  const confirmWeb = async (isbn: string) => {
    dispatch({ type: 'confirming', isbn });
    try {
      const res = await api.confirmWebBook({ isbn });
      dispatch({ type: 'resolved', isbn, candidate: candidateFromResolved(res, isbn) });
    } catch (e) {
      dispatch({ type: 'failed', isbn, error: errorMessage(e, 'Couldn’t save that. Try again.') });
    }
  };

  const rejectWeb = (isbn: string) => {
    dispatch({ type: 'notFound', isbn, rejected: true });
    openManual({ isbn });
  };

  /** The scan row whose step-by-step details are open. */
  const [detailIsbn, setDetailIsbn] = useState<string | null>(null);
  const detailEntry = detailIsbn ? queue.entries.find((e) => e.isbn === detailIsbn) : undefined;
  // A web match the user turned down reads as "not found" in its details.
  const detailProgress: LookupProgress | null =
    detailEntry?.progress && detailEntry.status === 'notFound'
      ? { ...detailEntry.progress, result: { kind: 'notFound', limited: detailEntry.limited } }
      : (detailEntry?.progress ?? null);

  const enqueue = (isbn: string): ScanOutcome => {
    if (queued.current.has(isbn)) return 'duplicate';
    queued.current.add(isbn);
    dispatch({ type: 'scanned', isbn });
    void lookup(isbn);
    return 'added';
  };

  const onBarcode = (data: string): ScanOutcome => {
    const read = readBarcode(data);
    return read.kind === 'isbn' ? enqueue(read.isbn) : 'notIsbn';
  };

  const removeFromQueue = (isbns: string[]) => {
    isbns.forEach((i) => queued.current.delete(i));
    dispatch({ type: 'removeMany', isbns });
  };

  // ---------- Search ----------
  const pickWork = async (r: OlSearchResult, origin: AddMode = 'search') => {
    setResolvingKey(r.workKey);
    try {
      const res = await api.resolveBook({ olWorkKey: r.workKey });
      setStep({ kind: 'confirm', candidates: [candidateFromResolved(res)], origin });
    } catch (e) {
      toastError(e, 'Couldn’t load that book. Please try again.');
    } finally {
      setResolvingKey(null);
    }
  };

  /** A typed ISBN in Search: the steps show in a dialog unless the book turns up at once. */
  const [single, setSingle] = useState<{
    isbn: string;
    progress: LookupProgress | null;
    open: boolean;
    confirming: boolean;
    confirmError: string | null;
  } | null>(null);
  const singleRun = useRef(0);
  const singleShown = useRef(false);

  const pickIsbn = async (isbn: string) => {
    const run = ++singleRun.current;
    const current = () => singleRun.current === run;
    setResolvingKey(isbn);
    setSingle({ isbn, progress: null, open: false, confirming: false, confirmError: null });
    // A quick hit goes straight to the next step; only a slower lookup shows its steps.
    singleShown.current = false;
    const reveal = setTimeout(() => {
      if (!current()) return;
      singleShown.current = true;
      setSingle((s) => (s ? { ...s, open: true } : s));
    }, 600);
    const final = await runIsbnLookup(isbn, { lookup: api.lookupBook }, (progress) => {
      if (current()) setSingle((s) => (s ? { ...s, progress } : s));
    });
    clearTimeout(reveal);
    if (!current()) return;
    if (final.result?.kind === 'found') {
      const shown = singleShown.current;
      setSingle((s) => (s ? { ...s, progress: final } : s));
      // If the steps were on screen, let "Found" register before moving on.
      if (shown) await new Promise((r) => setTimeout(r, 700));
      if (!current() || final.result?.kind !== 'found') return;
      setResolvingKey(null);
      setSingle(null);
      setStep({ kind: 'confirm', candidates: [final.result.candidate], origin: 'search' });
    } else {
      setResolvingKey(null);
      setSingle((s) => (s ? { ...s, progress: final, open: true } : s));
    }
  };

  const closeSingle = () => {
    singleRun.current += 1;
    setResolvingKey(null);
    setSingle(null);
  };

  const confirmSingle = async () => {
    if (!single) return;
    const { isbn } = single;
    setSingle((s) => (s ? { ...s, confirming: true, confirmError: null } : s));
    try {
      const res = await api.confirmWebBook({ isbn });
      setSingle(null);
      setStep({
        kind: 'confirm',
        candidates: [candidateFromResolved(res, isbn)],
        origin: 'search',
      });
    } catch (e) {
      const message = errorMessage(e, 'Couldn’t save that. Try again.');
      setSingle((s) => (s ? { ...s, confirming: false, confirmError: message } : s));
    }
  };

  const openManual = (prefill: ManualPrefill) => {
    setManual((m) => ({ key: m.key + 1, prefill }));
    setMode('manual');
    setStep({ kind: 'pick' });
  };

  // ---------- Steps ----------
  const onSaved = (result: SavedResult, origin: Origin) => {
    if (result.isbns.length) removeFromQueue(result.isbns.filter((i) => queued.current.has(i)));
    if (origin === 'manual') setManual((m) => ({ key: m.key + 1, prefill: {} }));
    setStep({ kind: 'done', result, origin });
    const matches = wishlistMatches(result.workIds, wishlist);
    if (matches.length) setWishlistPrompt({ open: true, matches });
  };

  // Back from the header, Android hardware Back and the back gesture all land here: Review goes
  // back a step, and leaving with a scan queue or typed text asks first (E8, F2, QA-ANDROID 3).
  const decision = leaveDecision({
    step: step.kind,
    confirmOrigin: step.kind === 'confirm' ? step.origin : undefined,
    queued: queue.entries.length,
    typed: manualDraft,
  });
  usePreventRemove(!leaving && decision.kind !== 'leave', ({ repeat }) => {
    if (decision.kind === 'stepBack') setStep({ kind: 'pick' });
    else if (decision.kind === 'confirm') setConfirmLeave({ ...decision, repeat });
  });

  // Leaving goes through `close`, so the guard above sees it too.
  const backFromStep = () => (decision.kind === 'stepBack' ? setStep({ kind: 'pick' }) : close());

  const discard = () => {
    const blocked = confirmLeave;
    setConfirmLeave(null);
    setLeaving(true);
    blocked?.repeat();
  };
  const discardText = discardCopy(confirmLeave?.queued ?? 0, confirmLeave?.typed ?? false);

  const title =
    step.kind === 'confirm'
      ? step.candidates.length > 1
        ? `Add ${step.candidates.length} books`
        : 'Add this book'
      : step.kind === 'done'
        ? 'Added'
        : 'Add books';

  const showPick = step.kind === 'pick';

  return (
    <Screen
      scroll={false}
      keyboard
      safeBottom={false}
      header={<ScreenHeader title={title} back={step.kind === 'done' ? close : backFromStep} />}
    >
      {/* The pick view stays mounted (hidden) so the search text and queue survive "back". */}
      <View className={cn('flex-1', !showPick && 'hidden')}>
        <View className="px-4 py-3">
          <SegmentedControl<AddMode> options={MODES} value={mode} onChange={setMode} />
        </View>
        <View className={cn('flex-1', mode !== 'search' && 'hidden')}>
          <SearchPanel
            ownedWorkIds={ownedWorkIds}
            resolvingKey={resolvingKey}
            onPickWork={(r) => void pickWork(r)}
            onPickIsbn={(i) => void pickIsbn(i)}
            onManual={openManual}
          />
        </View>
        <View className={cn('flex-1', mode !== 'scan' && 'hidden')}>
          <ScanPanel
            queue={queue}
            ownedWorkIds={ownedWorkIds}
            active={showPick && mode === 'scan'}
            onBarcode={onBarcode}
            onIsbn={enqueue}
            onRetry={(isbn) => {
              dispatch({ type: 'retry', isbn });
              void lookup(isbn);
            }}
            onRemove={(isbn) => removeFromQueue([isbn])}
            onClear={() => {
              queued.current.clear();
              dispatch({ type: 'clear' });
            }}
            onManual={(isbn) => openManual({ isbn })}
            onReview={() => {
              const candidates = summariseScanQueue(queue).readyCandidates;
              if (candidates.length) setStep({ kind: 'confirm', candidates, origin: 'scan' });
            }}
            onConfirmWeb={(isbn) => void confirmWeb(isbn)}
            onRejectWeb={rejectWeb}
            onDetails={setDetailIsbn}
          />
        </View>
        <View className={cn('flex-1', mode !== 'manual' && 'hidden')}>
          <ManualPanel
            key={manual.key}
            prefill={manual.prefill}
            autoFocus={mode === 'manual'}
            ownedWorkIds={ownedWorkIds}
            resolvingKey={resolvingKey}
            // "Is it one of these?" picked a catalogue record instead of the typed book.
            onPickWork={(r) => void pickWork(r, 'manual')}
            onContinue={(c) => setStep({ kind: 'confirm', candidates: [c], origin: 'manual' })}
            onDraftChange={onManualDraft}
          />
        </View>
      </View>

      {step.kind === 'work' && workIdParam ? (
        <WorkStep
          uid={uid}
          workId={workIdParam}
          ownedWorkIds={ownedWorkIds}
          preferredShelfId={preferredShelfId}
          onSaved={(r) => onSaved(r, 'work')}
          onOtherWay={() => setStep({ kind: 'pick' })}
        />
      ) : null}

      {step.kind === 'confirm' ? (
        <ConfirmStep
          candidates={step.candidates}
          ownedWorkIds={ownedWorkIds}
          preferredShelfId={preferredShelfId}
          onRemove={
            step.candidates.length > 1
              ? (key) => {
                  const rest = step.candidates.filter((c) => c.key !== key);
                  setStep(rest.length ? { ...step, candidates: rest } : { kind: 'pick' });
                }
              : undefined
          }
          onSaved={(r) => onSaved(r, step.origin)}
        />
      ) : null}

      {step.kind === 'done' ? (
        <AddedStep
          result={step.result}
          onDone={close}
          onAddMore={() => setStep({ kind: 'pick' })}
        />
      ) : null}
      {/* Step-by-step details of a scanned book's lookup. */}
      <LookupDialog
        open={!!detailEntry}
        isbn={detailEntry?.isbn ?? null}
        progress={detailProgress}
        confirming={detailEntry?.status === 'confirming'}
        confirmError={detailEntry?.status === 'suggested' ? detailEntry.error : null}
        dismissLabel="Close"
        onClose={() => setDetailIsbn(null)}
        onConfirm={() => {
          if (detailEntry) void confirmWeb(detailEntry.isbn);
          setDetailIsbn(null);
        }}
        onManual={() => {
          setDetailIsbn(null);
          if (detailEntry) rejectWeb(detailEntry.isbn);
        }}
        onRetry={() => {
          setDetailIsbn(null);
          if (detailEntry) {
            dispatch({ type: 'retry', isbn: detailEntry.isbn });
            void lookup(detailEntry.isbn);
          }
        }}
      />
      {/* A typed ISBN in Search. */}
      <LookupDialog
        open={!!single?.open}
        isbn={single?.isbn ?? null}
        progress={single?.progress ?? null}
        confirming={single?.confirming}
        confirmError={single?.confirmError}
        onClose={closeSingle}
        onConfirm={() => void confirmSingle()}
        onManual={() => {
          const isbn = single?.isbn;
          closeSingle();
          if (isbn) openManual({ isbn });
        }}
        onRetry={() => {
          if (single) void pickIsbn(single.isbn);
        }}
      />
      <WishlistPrompt
        uid={uid}
        open={wishlistPrompt.open}
        matches={wishlistPrompt.matches}
        onClose={() => setWishlistPrompt((p) => ({ ...p, open: false }))}
      />
      <AlertDialog
        open={confirmLeave !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmLeave(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{discardText.title}</AlertDialogTitle>
            <AlertDialogDescription>{discardText.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>{discardText.keep}</Text>
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" onPress={discard}>
              <Text>Discard</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Screen>
  );
}

function candidateFromWork(work: WithId<Work>): AddCandidate {
  return {
    key: work.id,
    workId: work.id,
    title: work.title,
    authors: work.authors,
    coverUrl: work.coverUrl,
    isCustom: work.isCustom,
    isbn: null,
    language: null,
  };
}

/** "I own this" from a Book page: confirm a copy of a known Book. */
function WorkStep({
  uid,
  workId,
  ownedWorkIds,
  preferredShelfId,
  onSaved,
  onOtherWay,
}: {
  uid: string;
  workId: string;
  ownedWorkIds: ReadonlySet<string>;
  preferredShelfId: string | null;
  onSaved(r: SavedResult): void;
  onOtherWay(): void;
}) {
  const { work, loading, error } = useWork(workId);
  const candidates = useMemo(() => (work ? [candidateFromWork(work)] : []), [work]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }
  // Hand-entered books belong to whoever typed them in; others add their own.
  if (!work || error || (work.isCustom && work.createdBy !== uid)) {
    return (
      <EmptyState
        icon={BookX}
        title="Can’t add this book from here"
        description="Search for it, scan its barcode, or type in the details to add your copy."
      >
        <Button onPress={onOtherWay}>
          <Text>Add it another way</Text>
        </Button>
      </EmptyState>
    );
  }
  return (
    <ConfirmStep
      candidates={candidates}
      ownedWorkIds={ownedWorkIds}
      preferredShelfId={preferredShelfId}
      onSaved={onSaved}
    />
  );
}
