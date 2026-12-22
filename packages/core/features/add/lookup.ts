/**
 * Step-by-step ISBN lookup. Each source is its own call, so the app can show which one it is
 * checking and why a lookup takes a while: LendShelf → Open Library → Google Books → web search
 * (the last only where the backend has it on). The first hit ends the lookup.
 */
import type { LookupBookResponse, LookupSource, WebSuggestion } from '../../lib/api';
import { errorMessage } from '../../lib/errors';

import { candidateFromResolved, type AddCandidate } from './types';

export type { LookupSource };

/** `skipped`: not needed, an earlier source found the book. */
export type StepStatus = 'waiting' | 'checking' | 'missing' | 'found' | 'failed' | 'skipped';

export interface LookupStep {
  source: LookupSource;
  status: StepStatus;
}

export type LookupResult =
  | { kind: 'found'; candidate: AddCandidate; source: LookupSource }
  | { kind: 'suggested'; suggestion: WebSuggestion }
  /** `limited`: web search was skipped, today's web lookups are used up. */
  | { kind: 'notFound'; limited: boolean }
  | { kind: 'error'; message: string };

export interface LookupProgress {
  steps: LookupStep[];
  /** When the step being checked started (ms), for "taking longer" hints. */
  stepStartedAt: number;
  result: LookupResult | null;
}

export const STEP_COPY: Record<LookupSource, { name: string; about: string }> = {
  library: { name: 'LendShelf', about: 'Books other readers have added' },
  openLibrary: { name: 'Open Library', about: 'The free public book catalogue' },
  googleBooks: { name: 'Google Books', about: 'Google’s book catalogue' },
  web: { name: 'Web search', about: 'Bookshop and publisher listings' },
};

/**
 * Seconds after which a step gets a "taking longer" hint. Catalogues answer in about a second;
 * web search (Gemini with Google Search) usually needs 2 or 3, sometimes up to 10.
 */
export const SLOW_AFTER_S: Record<LookupSource, number> = {
  library: 4,
  openLibrary: 5,
  googleBooks: 5,
  web: 8,
};

const DEFAULT_PLAN: LookupSource[] = ['openLibrary', 'googleBooks'];
/** The steps after LendShelf, as the backend last reported them (it may have web search on). */
let knownPlan: LookupSource[] = DEFAULT_PLAN;

/** Test support. */
export function resetKnownPlan() {
  knownPlan = DEFAULT_PLAN;
}

export function initialProgress(now: number): LookupProgress {
  return {
    steps: ['library' as const, ...knownPlan].map((source, i) => ({
      source,
      status: i === 0 ? 'checking' : 'waiting',
    })),
    stepStartedAt: now,
    result: null,
  };
}

/** Name of the step being checked, or null when the lookup has finished. */
export function currentStep(p: LookupProgress): LookupStep | null {
  return p.result ? null : (p.steps.find((s) => s.status === 'checking') ?? null);
}

/** "Open Library and Google Books" */
function joinNames(sources: LookupSource[]): string {
  const names = sources.map((s) => STEP_COPY[s].name);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    : (names[0] ?? '');
}

export interface LookupDeps {
  lookup(req: { isbn: string; source: LookupSource }): Promise<LookupBookResponse>;
  now?(): number;
}

/**
 * Run the lookup, reporting progress after every change. Resolves with the final progress
 * (its `result` is always set). A call that fails outright (no connection) ends the lookup with
 * an error; a source that doesn't answer is marked and the next one is tried.
 */
export async function runIsbnLookup(
  isbn: string,
  deps: LookupDeps,
  onUpdate: (p: LookupProgress) => void
): Promise<LookupProgress> {
  const now = deps.now ?? Date.now;
  let p = initialProgress(now());
  onUpdate(p);
  let limited = false;

  const set = (next: LookupProgress) => {
    p = next;
    onUpdate(p);
  };
  const mark = (i: number, status: StepStatus) =>
    p.steps.map((s, j) => (j === i ? { ...s, status } : s));
  const finish = (steps: LookupStep[], result: LookupResult) =>
    set({
      ...p,
      steps: steps.map((s) =>
        s.status === 'waiting' || s.status === 'checking' ? { ...s, status: 'skipped' } : s
      ),
      result,
    });

  for (let i = 0; i < p.steps.length; i++) {
    const source = (p.steps[i] as LookupStep).source;
    if (i > 0) set({ ...p, steps: mark(i, 'checking'), stepStartedAt: now() });

    let res: LookupBookResponse;
    try {
      res = await deps.lookup({ isbn, source });
    } catch (e) {
      finish(mark(i, 'failed'), {
        kind: 'error',
        message: errorMessage(e, 'Couldn’t look this up.'),
      });
      return p;
    }

    if ('plan' in res && res.plan && source === 'library') {
      knownPlan = res.plan;
      // Keep the LendShelf step, replace the rest with the backend's plan.
      p = {
        ...p,
        steps: [
          p.steps[0] as LookupStep,
          ...res.plan.map((s) => ({ source: s, status: 'waiting' as const })),
        ],
      };
    }

    switch (res.status) {
      case 'found':
        finish(mark(i, 'found'), {
          kind: 'found',
          candidate: candidateFromResolved(res.book, isbn),
          source,
        });
        return p;
      case 'suggested':
        finish(mark(i, 'found'), { kind: 'suggested', suggestion: res.suggestion });
        return p;
      case 'notFound':
        p = { ...p, steps: mark(i, 'missing') };
        break;
      case 'unavailable':
        if (res.reason === 'limit') limited = true;
        p = { ...p, steps: mark(i, 'failed') };
        break;
    }
  }

  const failed = p.steps.filter((s) => s.status === 'failed' && !(s.source === 'web' && limited));
  if (failed.length) {
    const names = joinNames(failed.map((s) => s.source));
    finish(p.steps, {
      kind: 'error',
      message: `${names} didn’t answer, so we can’t be sure. Try again in a moment, or type it in.`,
    });
  } else {
    finish(p.steps, { kind: 'notFound', limited });
  }
  return p;
}

/** "openlibrary.org" from a URL (for "Seen on …"). */
export function siteName(url: string): string {
  const m = /^https?:\/\/(?:www\.)?([^/?#:]+)/i.exec(url);
  return m ? (m[1] as string).toLowerCase() : url;
}
