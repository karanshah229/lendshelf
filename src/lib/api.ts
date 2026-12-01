/**
 * Typed wrappers for every callable Cloud Function (SPEC §5). Names and payloads match the spec.
 * Dates cross the wire as ISO strings.
 */
import { callable } from '@/lib/firebase';
import type { ConfirmReturnReason, DeclineReason, Work } from '@/types/model';

// ---------- Profile & contacts ----------

export interface CompleteProfileRequest {
  name: string;
  /** Optional; '' or null clears it. Omit to leave unchanged. */
  pickupNote?: string | null;
}
export interface OkResponse {
  ok: boolean;
}

export interface SyncContactsRequest {
  /** E.164 numbers, at most 5000. */
  phones: string[];
  /**
   * Allow removing more than half of the existing links. Without it the server keeps them
   * (shrink guard) and reports `skippedRemovals`. Send only for a deliberate "Sync now",
   * never from an automatic re-sync.
   */
  replace?: boolean;
}
export interface SyncedLink {
  ownerId: string;
  ownerPhone: string;
  /** The owner's profile name (null if they haven't set one yet). */
  name: string | null;
}
export interface SyncContactsResponse {
  /** The caller's links after the sync (matches, plus any the shrink guard kept). */
  links: SyncedLink[];
  /** Links the shrink guard kept instead of removing; 0 normally. */
  skippedRemovals: number;
}

// ---------- Books ----------

export type ResolveBookRequest =
  { isbn: string } | { olWorkKey: string; isbn?: string } | { gbVolumeId: string; isbn?: string };

/** `work` as returned over the wire: timestamps are not meaningful client-side. */
export type ResolvedWork = Omit<Work, 'createdAt' | 'updatedAt'>;

export interface ResolvedEdition {
  isbn: string | null;
  coverUrl: string | null;
  language: string | null;
  publisher: string | null;
  publishYear: number | null;
}

export interface ResolveBookResponse {
  workId: string;
  work: ResolvedWork;
  edition: ResolvedEdition;
}

// ---------- Shelves ----------

export interface SetShelfVisibilityRequest {
  shelfId: string;
  isPublic: boolean;
}
export interface SetShelfVisibilityResponse {
  /** Number of items whose `sharedWithContacts` changed. */
  updated: number;
}

export interface DeleteShelfRequest {
  shelfId: string;
  moveToShelfId: string;
}
export interface DeleteShelfResponse {
  moved: number;
}

// ---------- Loans ----------

export interface RequestLoanRequest {
  itemId: string;
  message?: string;
}
export interface RequestLoanResponse {
  loanId: string;
  ownerPhone: string;
}

export interface RespondToRequestRequest {
  loanId: string;
  accept: boolean;
  /** ISO date; defaults to +21 days on the server. */
  dueDate?: string;
  /** Accept with no due date (DECISIONS #12a); `dueDate` must then be absent. */
  noDueDate?: true;
  /** Decline only (optional). 'lentToSomeoneElse' also creates the borrower's back-watch. */
  reason?: DeclineReason;
}

export interface LoanIdRequest {
  loanId: string;
}

export interface ConfirmReturnRequest {
  loanId: string;
  /** Default 'returned'. 'notCollected': owner, active loans only; no review prompt, watchers told "available again". */
  reason?: ConfirmReturnReason;
}

export interface RecordLoanRequest {
  itemId: string;
  borrowerName: string;
  /** E.164 */
  borrowerPhone?: string;
  /** ISO date; defaults to +21 days on the server. */
  dueDate?: string;
  /** Lend with no due date (DECISIONS #12a); `dueDate` must then be absent. */
  noDueDate?: true;
}
export interface RecordLoanResponse {
  loanId: string;
  /** The borrower's number belongs to someone on LendShelf (picked or typed). */
  onApp: boolean;
}

/** A new due date, or `noDueDate: true` to remove it (DECISIONS #12a). */
export type UpdateDueDateRequest = { loanId: string } & (
  { dueDate: string; noDueDate?: never } | { noDueDate: true; dueDate?: never }
);

// ---------- Push ----------

export interface PushTokenRequest {
  /** Expo push token of this device. */
  token: string;
}

export interface DeleteAccountResponse {
  ok: boolean;
  /** Counts of deleted documents per collection. */
  deleted: Record<string, number>;
}

// ---------- Callables ----------
//
// Error codes worth handling (check with errorCode() from @/lib/errors):
//   resolveBook: 'not-found' → offer a custom book; 'unavailable' → catalogues are down.
//   deleteAccount: sign out client-side after it resolves.

export const api = {
  completeProfile: callable<CompleteProfileRequest, OkResponse>('completeProfile'),
  syncContacts: callable<SyncContactsRequest, SyncContactsResponse>('syncContacts'),
  resolveBook: callable<ResolveBookRequest, ResolveBookResponse>('resolveBook'),
  setShelfVisibility: callable<SetShelfVisibilityRequest, SetShelfVisibilityResponse>(
    'setShelfVisibility'
  ),
  deleteShelf: callable<DeleteShelfRequest, DeleteShelfResponse>('deleteShelf'),
  requestLoan: callable<RequestLoanRequest, RequestLoanResponse>('requestLoan'),
  respondToRequest: callable<RespondToRequestRequest, OkResponse>('respondToRequest'),
  cancelRequest: callable<LoanIdRequest, OkResponse>('cancelRequest'),
  recordLoan: callable<RecordLoanRequest, RecordLoanResponse>('recordLoan'),
  markReturned: callable<LoanIdRequest, OkResponse>('markReturned'),
  confirmReturn: callable<ConfirmReturnRequest, OkResponse>('confirmReturn'),
  /** Owner: "Not back yet", returnPending → active. */
  markNotReturned: callable<LoanIdRequest, OkResponse>('markNotReturned'),
  updateDueDate: callable<UpdateDueDateRequest, OkResponse>('updateDueDate'),
  registerPushToken: callable<PushTokenRequest, OkResponse>('registerPushToken'),
  unregisterPushToken: callable<PushTokenRequest, OkResponse>('unregisterPushToken'),
  deleteAccount: callable<Record<string, never>, DeleteAccountResponse>('deleteAccount'),
} as const;

export type Api = typeof api;
