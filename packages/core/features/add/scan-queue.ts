/**
 * Review queue for continuous barcode scanning. Each new ISBN is resolved in the background;
 * the queue tracks progress per book and ignores repeat scans of the same ISBN.
 * Newest scans come first.
 */
import type { WebSuggestion } from '../../lib/api';

import type { LookupProgress } from './lookup';
import type { AddCandidate } from './types';

/**
 * `suggested`: web search found a likely match that the user must confirm before it can be
 * added; `confirming`: that confirmation is being saved.
 */
export type ScanStatus = 'resolving' | 'ready' | 'suggested' | 'confirming' | 'notFound' | 'error';

export interface ScanEntry {
  isbn: string;
  status: ScanStatus;
  candidate: AddCandidate | null;
  error: string | null;
  /** Which sources were checked and how they answered (for the live steps and "Details"). */
  progress: LookupProgress | null;
  suggestion: WebSuggestion | null;
  /** Not found, and web search was skipped because today's web lookups are used up. */
  limited: boolean;
}

export interface ScanQueueState {
  entries: ScanEntry[];
}

export type ScanQueueAction =
  | { type: 'scanned'; isbn: string }
  | { type: 'progress'; isbn: string; progress: LookupProgress }
  | { type: 'resolved'; isbn: string; candidate: AddCandidate }
  | { type: 'suggested'; isbn: string; suggestion: WebSuggestion }
  | { type: 'confirming'; isbn: string }
  /** `rejected`: the user said the web suggestion isn't their book. */
  | { type: 'notFound'; isbn: string; limited?: boolean; rejected?: boolean }
  | { type: 'failed'; isbn: string; error: string }
  | { type: 'retry'; isbn: string }
  | { type: 'remove'; isbn: string }
  | { type: 'removeMany'; isbns: readonly string[] }
  | { type: 'clear' };

export const initialScanQueue: ScanQueueState = { entries: [] };

export function hasIsbn(state: ScanQueueState, isbn: string): boolean {
  return state.entries.some((e) => e.isbn === isbn);
}

function patch(
  state: ScanQueueState,
  isbn: string,
  fn: (e: ScanEntry) => ScanEntry
): ScanQueueState {
  let changed = false;
  const entries = state.entries.map((e) => {
    if (e.isbn !== isbn) return e;
    const next = fn(e);
    if (next !== e) changed = true;
    return next;
  });
  return changed ? { entries } : state;
}

export function scanQueueReducer(state: ScanQueueState, action: ScanQueueAction): ScanQueueState {
  switch (action.type) {
    case 'scanned':
      if (hasIsbn(state, action.isbn)) return state;
      return {
        entries: [
          {
            isbn: action.isbn,
            status: 'resolving',
            candidate: null,
            error: null,
            progress: null,
            suggestion: null,
            limited: false,
          },
          ...state.entries,
        ],
      };
    case 'progress':
      return patch(state, action.isbn, (e) =>
        e.status === 'resolving' ? { ...e, progress: action.progress } : e
      );
    case 'suggested':
      return patch(state, action.isbn, (e) => ({
        ...e,
        status: 'suggested',
        suggestion: action.suggestion,
        error: null,
      }));
    case 'confirming':
      return patch(state, action.isbn, (e) =>
        e.status === 'suggested' ? { ...e, status: 'confirming', error: null } : e
      );
    case 'resolved':
      return patch(state, action.isbn, (e) => ({
        ...e,
        status: 'ready',
        candidate: action.candidate,
        error: null,
      }));
    case 'notFound':
      return patch(state, action.isbn, (e) => ({
        ...e,
        status: 'notFound',
        candidate: null,
        error: null,
        suggestion: action.rejected ? null : e.suggestion,
        limited: action.limited ?? false,
      }));
    case 'failed':
      // Saving a confirmed web match failed: keep the match so the user can try again.
      if (state.entries.some((e) => e.isbn === action.isbn && e.status === 'confirming')) {
        return patch(state, action.isbn, (e) => ({
          ...e,
          status: 'suggested',
          error: action.error,
        }));
      }
      return patch(state, action.isbn, (e) => ({
        ...e,
        status: 'error',
        candidate: null,
        error: action.error,
      }));
    case 'retry':
      return patch(state, action.isbn, (e) =>
        e.status === 'error' ? { ...e, status: 'resolving', error: null, progress: null } : e
      );
    case 'remove': {
      const entries = state.entries.filter((e) => e.isbn !== action.isbn);
      return entries.length === state.entries.length ? state : { entries };
    }
    case 'removeMany': {
      const drop = new Set(action.isbns);
      const entries = state.entries.filter((e) => !drop.has(e.isbn));
      return entries.length === state.entries.length ? state : { entries };
    }
    case 'clear':
      return state.entries.length ? initialScanQueue : state;
  }
}

export interface ScanQueueSummary {
  total: number;
  resolving: number;
  ready: number;
  /** Web matches waiting for the user's yes (confirming ones included). */
  suggested: number;
  notFound: number;
  error: number;
  /** Candidates ready to add, oldest scan first (shelf order). */
  readyCandidates: AddCandidate[];
}

export function summariseScanQueue(state: ScanQueueState): ScanQueueSummary {
  const s: ScanQueueSummary = {
    total: state.entries.length,
    resolving: 0,
    ready: 0,
    suggested: 0,
    notFound: 0,
    error: 0,
    readyCandidates: [],
  };
  for (const e of state.entries) {
    if (e.status === 'confirming') s.suggested += 1;
    else s[e.status] += 1;
    if (e.status === 'ready' && e.candidate) s.readyCandidates.unshift(e.candidate);
  }
  return s;
}
