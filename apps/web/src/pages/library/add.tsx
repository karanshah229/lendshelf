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
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { api, type ResolveBookRequest } from '@lendshelf/core/lib/api';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { PenLine, ScanBarcode, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useBlocker, useNavigate, useSearchParams } from 'react-router';

import { OfflineHint } from '@/components/offline';
import { Page } from '@/components/page';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AddedStep } from '@/features/add/added-step';
import { useCanScan, type ScanOutcome } from '@/features/add/barcode-camera';
import { ConfirmStep, type SavedResult } from '@/features/add/confirm-step';
import { LookupDialog } from '@/features/add/lookup-steps';
import { ManualPanel, type ManualPrefill } from '@/features/add/manual-panel';
import { ScanPanel } from '@/features/add/scan-panel';
import { SearchPanel } from '@/features/add/search-panel';
import {
  parseSharedBook,
  readShareParams,
  withoutShareParams,
  type SharedBook,
} from '@/features/add/shared-book';
import { WishlistPrompt } from '@/features/add/wishlist-prompt';
import { WorkStep } from '@/features/add/work-step';
import { toastError } from '@/lib/toast';

type Origin = AddMode | 'work';

type Step =
  | { kind: 'pick' }
  | { kind: 'work' }
  | { kind: 'confirm'; candidates: AddCandidate[]; origin: Origin }
  | { kind: 'done'; result: SavedResult; origin: Origin };

const MODES: { value: AddMode; label: string; icon: typeof Search }[] = [
  { value: 'search', label: 'Search', icon: Search },
  { value: 'scan', label: 'Scan', icon: ScanBarcode },
  { value: 'manual', label: 'Type it in', icon: PenLine },
];

/**
 * Add books: Search (Open Library) · Scan (camera where the browser can read barcodes, typed
 * ISBNs always, into a review queue) · Type it in, then collection, visibility, format and
 * language. Params: `mode`, `workId` (a copy of a known Book, from "I own this"), `shelfId`, and
 * the share target's `title`, `text` and `url` (another app shared a book link or ISBN).
 */
export default function AddPage() {
  const uid = useUid();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const workIdParam = params.get('workId') || undefined;
  const preferredShelfId = params.get('shelfId') || null;
  const canScan = useCanScan();
  /** What another app shared here, read once from the first URL. */
  const [shared] = useState<SharedBook | null>(() => {
    const input = readShareParams(params);
    return input ? parseSharedBook(input) : null;
  });

  const [mode, setMode] = useState<AddMode>(
    shared ? 'search' : (parseAddMode(params.get('mode')) ?? 'search')
  );
  const [step, setStep] = useState<Step>(workIdParam ? { kind: 'work' } : { kind: 'pick' });
  /** "Type it in" has unsaved text. */
  const [manualDraft, setManualDraft] = useState(false);
  const onManualDraft = useCallback((has: boolean) => setManualDraft(has), []);
  /** Set on "Discard" (or after saving) so leaving isn't blocked again. */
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

  const close = () => {
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate('/my-books', { replace: true });
  };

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

  const openManual = (prefill: ManualPrefill) => {
    setManual((m) => ({ key: m.key + 1, prefill }));
    setMode('manual');
    setStep({ kind: 'pick' });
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
  const resolve = async (req: ResolveBookRequest, key: string, origin: AddMode) => {
    setResolvingKey(key);
    try {
      const res = await api.resolveBook(req);
      setStep({ kind: 'confirm', candidates: [candidateFromResolved(res)], origin });
    } catch (e) {
      toastError(e, 'Couldn’t load that book. Please try again.');
    } finally {
      setResolvingKey(null);
    }
  };
  const pickWork = (r: OlSearchResult, origin: AddMode = 'search') =>
    resolve({ olWorkKey: r.workKey }, r.workKey, origin);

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

  // ---------- Shared from another app ----------
  // Once: look the book up, then drop the share params so Back or refresh doesn't do it again.
  // (A plain query is already in the search box: see `initialQuery` below.)
  const sharedHandled = useRef(false);
  useEffect(() => {
    if (!shared || sharedHandled.current) return;
    sharedHandled.current = true;
    setParams(withoutShareParams(params), { replace: true });
    // After this render, like a tap on a result would.
    queueMicrotask(() => {
      if (shared.kind === 'isbn') void pickIsbn(shared.isbn);
      else if (shared.kind === 'olWork')
        void resolve({ olWorkKey: shared.workKey }, shared.workKey, 'search');
      else if (shared.kind === 'gbVolume')
        void resolve({ gbVolumeId: shared.volumeId }, shared.volumeId, 'search');
    });
    // Runs once, on the first render's URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Steps ----------
  const onSaved = (result: SavedResult, origin: Origin) => {
    if (result.isbns.length) removeFromQueue(result.isbns.filter((i) => queued.current.has(i)));
    if (origin === 'manual') setManual((m) => ({ key: m.key + 1, prefill: {} }));
    setStep({ kind: 'done', result, origin });
    const matches = wishlistMatches(result.workIds, wishlist);
    if (matches.length) setWishlistPrompt({ open: true, matches });
  };

  // Browser Back from Review goes back a step; leaving with a scan queue or typed text asks
  // first (E8, F2). Links to other pages ask too; closing the tab gets the browser's own prompt.
  const decision = leaveDecision({
    step: step.kind,
    confirmOrigin: step.kind === 'confirm' ? step.origin : undefined,
    queued: queue.entries.length,
    typed: manualDraft,
  });
  /** Back was pressed on Review: the step went back, the navigation is cancelled. */
  const steppedBack = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) => {
    if (leaving || nextLocation.pathname === currentLocation.pathname) return false;
    if (decision.kind === 'stepBack') {
      if (historyAction !== 'POP') return false;
      steppedBack.current = true;
      setStep({ kind: 'pick' });
      return true;
    }
    return decision.kind === 'confirm';
  });
  const blocked = blocker.state === 'blocked';
  useEffect(() => {
    if (!blocked) return;
    if (steppedBack.current) {
      steppedBack.current = false;
      blocker.reset?.();
    } else if (decision.kind === 'leave') {
      blocker.proceed?.();
    }
  }, [blocked, blocker, decision.kind]);
  const askLeave = blocked && decision.kind === 'confirm';
  const discardText = discardCopy(
    decision.kind === 'confirm' ? decision.queued : 0,
    decision.kind === 'confirm' ? decision.typed : false
  );

  useEffect(() => {
    if (decision.kind !== 'confirm' || leaving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [decision.kind, leaving]);

  /** Set while "Discard" proceeds, so the dialog closing doesn't reset the blocker. */
  const discarding = useRef(false);
  const discard = () => {
    discarding.current = true;
    setLeaving(true);
    blocker.proceed?.();
  };

  let title = 'Add books';
  if (step.kind === 'confirm')
    title = step.candidates.length > 1 ? `Add ${step.candidates.length} books` : 'Add this book';
  else if (step.kind === 'done') title = 'Added';

  const showPick = step.kind === 'pick';
  const backToPick =
    step.kind === 'confirm' && step.origin !== 'work' ? () => setStep({ kind: 'pick' }) : undefined;

  return (
    <Page title={title} back width="narrow">
      {/* The pick view stays mounted (hidden) so the search text, queue and typed book survive
          a trip to Review and back. */}
      <div hidden={!showPick}>
        <OfflineHint className="mb-5">
          Searching and looking up ISBNs need a connection. You can still type a book in yourself.
        </OfflineHint>
        <Tabs
          value={mode}
          onValueChange={(v) => setMode(v as AddMode)}
          className="flex flex-col gap-5"
        >
          <TabsList aria-label="How to add" className="w-full">
            {MODES.map((m) => (
              <TabsTrigger key={m.value} value={m.value}>
                <m.icon aria-hidden className="size-4" />
                {m.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="search" forceMount className="data-[state=inactive]:hidden">
            <SearchPanel
              ownedWorkIds={ownedWorkIds}
              resolvingKey={resolvingKey}
              autoFocus={mode === 'search'}
              initialQuery={shared?.kind === 'search' ? shared.query : undefined}
              onPickWork={(r) => void pickWork(r)}
              onPickIsbn={(i) => void pickIsbn(i)}
              onManual={openManual}
            />
          </TabsContent>
          <TabsContent value="scan" forceMount className="data-[state=inactive]:hidden">
            <ScanPanel
              queue={queue}
              ownedWorkIds={ownedWorkIds}
              canScan={!!canScan}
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
          </TabsContent>
          <TabsContent value="manual" forceMount className="data-[state=inactive]:hidden">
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
          </TabsContent>
        </Tabs>
      </div>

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
          onBack={backToPick}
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
        open={askLeave}
        onOpenChange={(open) => !open && !discarding.current && blocker.reset?.()}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{discardText.title}</AlertDialogTitle>
            <AlertDialogDescription>{discardText.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{discardText.keep}</AlertDialogCancel>
            <AlertDialogAction destructive onClick={discard}>
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
