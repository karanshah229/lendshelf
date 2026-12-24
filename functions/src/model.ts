/**
 * Firestore data model for LendShelf. Mirrors SPEC.md §3.
 *
 * Every document type is generic over its timestamp type so the same shapes
 * can be reused by the admin SDK (firebase-admin Timestamp), the client SDKs
 * and plain-JSON fixtures.
 */
import type { Timestamp } from "firebase-admin/firestore";

export type Category = "book";
export type Visibility = "lendable" | "visible" | "hidden";
/** `web`: found by web search and confirmed by the user who scanned it (`confirmWebBook`). */
export type WorkSource = "openlibrary" | "googlebooks" | "web" | "custom";
export type BookFormat = "paperback" | "hardcover" | "other";
export type LoanState = "available" | "lent";
export type LoanStatus =
  | "requested"
  | "declined"
  | "cancelled"
  | "expired"
  | "active"
  | "returnPending"
  | "returned"
  /** The owner deleted their account while the borrower had the book. Terminal: no reminders. */
  | "ownerLeft";
/**
 * Why a request was declined. Optional when the owner declines; the server
 * sets "lentToSomeoneElse" when an accept or `recordLoan` declines the others.
 */
export type DeclineReason = "readingIt" | "notLending" | "lentToSomeoneElse";
/** Why a loan was closed without a return: never picked up, or the copy was deleted (requests). */
export type ClosedReason = "notCollected" | "copyRemoved";
/** `confirmReturn({ reason })`: "returned" (default) or "notCollected" (never picked up). */
export type ConfirmReturnReason = "returned" | "notCollected";
export type WatchType = "wishlist" | "back";

export const VISIBILITIES: readonly Visibility[] = ["lendable", "visible", "hidden"];
export const LOAN_STATUSES: readonly LoanStatus[] = [
  "requested",
  "declined",
  "cancelled",
  "expired",
  "active",
  "returnPending",
  "returned",
  "ownerLeft",
];
export const DECLINE_REASONS: readonly DeclineReason[] = ["readingIt", "notLending", "lentToSomeoneElse"];
export const CONFIRM_RETURN_REASONS: readonly ConfirmReturnReason[] = ["returned", "notCollected"];
/** Loans that still involve the item (block deletion, block new loans). */
export const OPEN_LOAN_STATUSES: readonly LoanStatus[] = ["requested", "active", "returnPending"];

export const REGION = "asia-south1";
export const TIME_ZONE = "Asia/Kolkata";
export const REQUEST_TTL_DAYS = 7;
export const DEFAULT_LOAN_DAYS = 21;
export const DEFAULT_SHELF_NAME = "My books";

/** Collection names. `_testPushes` is test support: written only in the test emulator. */
export const COL = {
  users: "users",
  profiles: "profiles",
  phoneIndex: "phoneIndex",
  links: "links",
  works: "works",
  isbnIndex: "isbnIndex",
  shelves: "shelves",
  items: "items",
  loans: "loans",
  reviews: "reviews",
  /** `readings/{workId}_{uid}` — what a user is reading and has read. */
  readings: "readings",
  watches: "watches",
  /** `rateLimits/{uid}` — backend-only per-user quotas. */
  rateLimits: "rateLimits",
  /** `webLookups/{isbn13}` — backend-only cache of web-search answers. */
  webLookups: "webLookups",
  testPushes: "_testPushes",
} as const;

/** `users/{uid}` — private to the user. */
export interface UserDoc<T = Timestamp> {
  phone: string;
  pushTokens: string[];
  /** FCM tokens of the web app on this user's browsers, newest last, at most 5. Written by the web client. */
  webPushTokens?: string[];
  createdAt: T;
  /** The terms of use version the user last accepted (`acceptTerms`); missing until then. */
  termsVersion?: number;
  /** When they accepted it (server time). */
  termsAcceptedAt?: T;
}

/** `profiles/{uid}` — readable by any signed-in user. */
export interface ProfileDoc<T = Timestamp> {
  name: string;
  pickupNote: string | null;
  /** false hides the user's reading from their contacts; missing means shared. */
  shareReading?: boolean;
  createdAt: T;
  updatedAt: T;
}

/** `phoneIndex/{e164}` — backend only. */
export interface PhoneIndexDoc {
  uid: string;
}

/** `links/{viewerId}_{ownerId}` — the viewer has the owner's number saved. */
export interface LinkDoc<T = Timestamp> {
  viewerId: string;
  ownerId: string;
  ownerPhone: string;
  createdAt: T;
}

/** `works/{workId}` — the Book. */
export interface WorkDoc<T = Timestamp> {
  category: Category;
  source: WorkSource;
  title: string;
  authors: string[];
  description: string | null;
  coverUrl: string | null;
  firstPublishYear: number | null;
  isCustom: boolean;
  createdBy: string | null;
  createdAt: T;
  updatedAt: T;
}

/** A work without its timestamps, as returned by `resolveBook`. */
export type WorkData = Omit<WorkDoc, "createdAt" | "updatedAt">;

/** Edition details for one ISBN (returned by `resolveBook`, cached in `isbnIndex`). */
export interface EditionInfo {
  isbn: string | null;
  coverUrl: string | null;
  language: string | null;
  publisher: string | null;
  publishYear: number | null;
}

/** `isbnIndex/{isbn13}` — backend only. `edition` is a cache of the edition details. */
export interface IsbnIndexDoc {
  workId: string;
  edition?: EditionInfo;
}

/** `webLookups/{isbn13}` — backend only. What web search said, so a rescan costs nothing. */
export interface WebLookupDoc<T = Timestamp> {
  /** Null: web search found no page showing this ISBN. */
  suggestion: {
    title: string;
    authors: string[];
    publisher: string | null;
    year: number | null;
    sources: { title: string; url: string }[];
  } | null;
  checkedAt: T;
}

/** `shelves/{shelfId}` — a user's collection. */
export interface ShelfDoc<T = Timestamp> {
  ownerId: string;
  name: string;
  isPublic: boolean;
  sortOrder: number;
  createdAt: T;
  updatedAt: T;
}

/** `items/{itemId}` — a copy. */
export interface ItemDoc<T = Timestamp> {
  ownerId: string;
  workId: string;
  category: Category;
  shelfId: string;
  visibility: Visibility;
  /** Derived: shelf.isPublic && visibility != "hidden". Enforced by rules. */
  sharedWithContacts: boolean;
  title: string;
  authors: string[];
  coverUrl: string | null;
  isCustom: boolean;
  isbn: string | null;
  format: BookFormat | null;
  language: string | null;
  /** Backend only. */
  loanState: LoanState;
  /** Backend only. */
  dueDate: T | null;
  /** Backend only. */
  activeLoanId: string | null;
  createdAt: T;
  updatedAt: T;
}

export type ReturnEventKind = "returnMarked" | "notBackYet";

/** One entry of `LoanDoc.returnEvents`. */
export interface ReturnEvent<T = Timestamp> {
  kind: ReturnEventKind;
  at: T;
}

/** `loans/{loanId}` — all writes go through callable functions. */
export interface LoanDoc<T = Timestamp> {
  itemId: string;
  workId: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  borrowerUid: string | null;
  borrowerName: string;
  borrowerPhone: string | null;
  title: string;
  coverUrl: string | null;
  status: LoanStatus;
  message: string | null;
  dueDate: T | null;
  requestedAt: T | null;
  startedAt: T | null;
  returnMarkedAt: T | null;
  returnedAt: T | null;
  updatedAt: T;
  /** Only on "declined" loans, when a reason was given or set by the server. Absent on older loans. */
  declineReason?: DeclineReason | null;
  /** Only on loans closed without a return ("cancelled" + "notCollected"). */
  closedReason?: ClosedReason | null;
  /**
   * Set by `markNotReturned` (owner: "Not back yet"); cleared when the borrower
   * marks it returned again or the loan closes. Absent on older loans.
   */
  notBackYetAt?: T | null;
  /**
   * Every "I've returned it" (`markReturned`) and "Not back yet" (`markNotReturned`), oldest
   * first, for the loan timeline: the single fields above are cleared or overwritten when it
   * goes back and forth. Absent on older loans.
   */
  returnEvents?: ReturnEvent<T>[];
  /** Set by `updateDueDate` when the owner last moved the due date. Absent on older loans. */
  dueChangedAt?: T | null;
  /** The due date before the first `updateDueDate` (for the timeline). Absent until then. */
  firstDueDate?: T | null;
  /** Set when the borrower deleted their account (`borrowerUid` is then null). */
  borrowerLeftAt?: T | null;
}

/** `reviews/{workId}_{uid}`. */
export interface ReviewDoc<T = Timestamp> {
  workId: string;
  authorId: string;
  authorName: string;
  rating: number;
  text: string | null;
  createdAt: T;
  updatedAt: T;
}

/** `watches/{uid}_{type}_{targetId}` — private to `uid`. */
export interface WatchDoc<T = Timestamp> {
  uid: string;
  type: WatchType;
  /** workId for "wishlist", itemId for "back". */
  targetId: string;
  workId: string;
  title: string;
  createdAt: T;
}

/** Test support: record written in the test emulator instead of calling the Expo push API. */
export interface TestPushDoc<T = Timestamp> {
  uids: string[];
  title: string;
  body: string;
  data: Record<string, string>;
  tokenCount: number;
  webTokenCount?: number;
  createdAt: T;
}

// ---- id helpers -----------------------------------------------------------

export const linkId = (viewerId: string, ownerId: string): string => `${viewerId}_${ownerId}`;
export const reviewId = (workId: string, uid: string): string => `${workId}_${uid}`;
export const watchId = (uid: string, type: WatchType, targetId: string): string => `${uid}_${type}_${targetId}`;
export const defaultShelfId = (uid: string): string => `default_${uid}`;
export const olWorkId = (olWorkKey: string): string => `ol_${olWorkKey}`;
export const gbWorkId = (volumeId: string): string => `gb_${volumeId}`;
export const webWorkId = (isbn13: string): string => `web_${isbn13}`;
