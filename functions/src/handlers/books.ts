import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";
import { Timestamp } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import {
  lookupIsbnIn,
  resolveBook as resolve,
  type BookStore,
  type CatalogueSource,
  type ResolveBookResult,
} from "../lib/books.js";
import { ts, type Caller, type Deps } from "../lib/context.js";
import { HttpsError, parseInput } from "../lib/errors.js";
import { normaliseIsbn } from "../lib/isbn.js";
import { consumeQuota, type Quota } from "../lib/rateLimit.js";
import type { CoverText } from "../lib/cover-read.js";
import type { WebSuggestion } from "../lib/web-lookup.js";
import { COL, webWorkId, type IsbnIndexDoc, type WebLookupDoc, type WorkData, type WorkDoc } from "../model.js";

const isbnField = z.string().trim().min(10).max(20);

export const resolveBookSchema = z.union([
  z.object({ olWorkKey: z.string().trim().min(3).max(40), isbn: isbnField.optional() }).strict(),
  z.object({ gbVolumeId: z.string().trim().min(4).max(40), isbn: isbnField.optional() }).strict(),
  z.object({ isbn: isbnField }).strict(),
]);

function stripTimestamps(doc: WorkDoc): WorkData {
  const { createdAt: _c, updatedAt: _u, ...rest } = doc;
  return rest;
}

/** Firestore-backed store for book resolution. */
export function firestoreBookStore(db: Firestore, now: () => Date): BookStore {
  return {
    async getIsbn(isbn13) {
      const s = await db.collection(COL.isbnIndex).doc(isbn13).get();
      return s.exists ? (s.data() as IsbnIndexDoc) : null;
    },
    async setIsbn(isbn13, doc) {
      await db.collection(COL.isbnIndex).doc(isbn13).set(doc);
    },
    async getWork(workId) {
      const s = await db.collection(COL.works).doc(workId).get();
      return s.exists ? stripTimestamps(s.data() as WorkDoc) : null;
    },
    async createWork(workId, work) {
      const ref = db.collection(COL.works).doc(workId);
      return db.runTransaction(async (tx) => {
        const s = await tx.get(ref);
        if (s.exists) return stripTimestamps(s.data() as WorkDoc);
        const t = ts(now());
        const doc: WorkDoc = { ...work, createdAt: t, updatedAt: t };
        tx.set(ref, doc);
        return work;
      });
    },
    async fillWorkCover(workId, coverUrl) {
      const ref = db.collection(COL.works).doc(workId);
      return db.runTransaction(async (tx) => {
        const s = await tx.get(ref);
        if (!s.exists) return null;
        const stored = stripTimestamps(s.data() as WorkDoc);
        if (stored.coverUrl) return stored;
        tx.update(ref, { coverUrl, updatedAt: ts(now()) });
        return { ...stored, coverUrl };
      });
    },
  };
}

export async function resolveBook(deps: Deps, _caller: Caller, data: unknown): Promise<ResolveBookResult> {
  const input = parseInput(resolveBookSchema, data);
  try {
    return await resolve(input, {
      store: firestoreBookStore(deps.db, deps.now),
      fetch: deps.fetch,
      googleBooksKey: deps.googleBooksKey,
    });
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", "Looking up the book failed. Please try again.");
  }
}

// ---- step-by-step ISBN lookup ------------------------------------------------

/** Every place an ISBN lookup can look, in order. The app shows one step per source. */
export type LookupSource = CatalogueSource | "web";

export const lookupBookSchema = z
  .object({ isbn: isbnField, source: z.enum(["library", "openLibrary", "googleBooks", "web"]) })
  .strict();

export type LookupBookResult =
  /** `plan`: on a `library` call, the sources to try next (web only where it's on). */
  | { status: "found"; book: ResolveBookResult; plan?: LookupSource[] }
  /** Web search thinks it's this book; the user confirms it with `confirmWebBook`. */
  | { status: "suggested"; suggestion: WebSuggestion }
  | { status: "notFound"; plan?: LookupSource[] }
  /** That source didn't answer (`limit`: the caller used up today's web lookups). */
  | { status: "unavailable"; reason?: "limit" };

/** Web lookups each user may run per day (cached answers don't count). */
export const WEB_LOOKUP_QUOTA: Quota = { key: "webLookup", limit: 30, windowMs: 24 * 60 * 60 * 1000 };
/**
 * How long a web answer is reused: a found book for 30 days, "nothing found"
 * for 1 (web search often finds a book on a later try).
 */
const WEB_FOUND_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const WEB_MISS_TTL_MS = 24 * 60 * 60 * 1000;

export function lookupPlan(deps: Pick<Deps, "webLookup">): LookupSource[] {
  return deps.webLookup ? ["openLibrary", "googleBooks", "web"] : ["openLibrary", "googleBooks"];
}

/** A cached web answer that is still fresh, or undefined when web search must run. */
export function freshWebAnswer(doc: WebLookupDoc<Timestamp> | null, now: Date): WebLookupDoc["suggestion"] | undefined {
  if (!doc) return undefined;
  const age = now.getTime() - doc.checkedAt.toMillis();
  return age < (doc.suggestion ? WEB_FOUND_TTL_MS : WEB_MISS_TTL_MS) ? doc.suggestion : undefined;
}

function validIsbn(raw: string): string {
  const isbn = normaliseIsbn(raw);
  if (!isbn) throw new HttpsError("invalid-argument", `"${raw}" isn't a valid ISBN-10 or ISBN-13.`);
  return isbn;
}

async function lookupOnWeb(deps: Deps, caller: Caller, isbn: string): Promise<LookupBookResult> {
  if (!deps.webLookup) return { status: "notFound" };
  // Someone may have confirmed it since this scan started.
  const indexed = await lookupIsbnIn("library", isbn, {
    store: firestoreBookStore(deps.db, deps.now),
    fetch: deps.fetch,
  });
  if (indexed.status === "found") return { status: "found", book: indexed.book };

  const ref = deps.db.collection(COL.webLookups).doc(isbn);
  const snap = await ref.get();
  const cached = freshWebAnswer(snap.exists ? (snap.data() as WebLookupDoc) : null, deps.now());
  if (cached !== undefined) return cached ? { status: "suggested", suggestion: cached } : { status: "notFound" };

  try {
    await consumeQuota(deps.db, caller.uid, WEB_LOOKUP_QUOTA, deps.now());
  } catch (err) {
    if (err instanceof HttpsError && err.code === "resource-exhausted")
      return { status: "unavailable", reason: "limit" };
    throw err;
  }
  let suggestion: WebSuggestion | null;
  try {
    suggestion = await deps.webLookup(isbn);
  } catch (err) {
    logger.warn("Web lookup failed", { isbn, error: String(err) });
    return { status: "unavailable" };
  }
  const doc: WebLookupDoc = { suggestion, checkedAt: ts(deps.now()) };
  await ref.set(doc);
  logger.info("Web lookup", { isbn, found: !!suggestion });
  return suggestion ? { status: "suggested", suggestion } : { status: "notFound" };
}

/** Look an ISBN up in one source; the app calls this once per step it shows. */
export async function lookupBook(deps: Deps, caller: Caller, data: unknown): Promise<LookupBookResult> {
  const input = parseInput(lookupBookSchema, data);
  const isbn = validIsbn(input.isbn);
  try {
    if (input.source === "web") return await lookupOnWeb(deps, caller, isbn);
    const outcome = await lookupIsbnIn(input.source, isbn, {
      store: firestoreBookStore(deps.db, deps.now),
      fetch: deps.fetch,
      googleBooksKey: deps.googleBooksKey,
    });
    const plan = input.source === "library" ? { plan: lookupPlan(deps) } : {};
    if (outcome.status === "found") return { status: "found", book: outcome.book, ...plan };
    if (outcome.status === "notFound") return { status: "notFound", ...plan };
    logger.warn("Book source unavailable", { source: input.source, error: String(outcome.error) });
    return { status: "unavailable" };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", "Looking up the book failed. Please try again.");
  }
}

export const confirmWebBookSchema = z.object({ isbn: isbnField }).strict();

/**
 * The user confirmed web search's suggestion: make it a Book and remember the
 * ISBN, so the next scan finds it in LendShelf straight away. Only a
 * suggestion the backend stored is used; the client sends just the ISBN.
 */
export async function confirmWebBook(deps: Deps, caller: Caller, data: unknown): Promise<ResolveBookResult> {
  const isbn = validIsbn(parseInput(confirmWebBookSchema, data).isbn);
  const store = firestoreBookStore(deps.db, deps.now);
  const indexed = await lookupIsbnIn("library", isbn, { store, fetch: deps.fetch });
  if (indexed.status === "found") return indexed.book;

  const snap = await deps.db.collection(COL.webLookups).doc(isbn).get();
  const suggestion = snap.exists ? (snap.data() as WebLookupDoc).suggestion : null;
  if (!suggestion) {
    throw new HttpsError("failed-precondition", "There's no web result to confirm for this ISBN. Look it up again.");
  }
  const workId = webWorkId(isbn);
  const work = await store.createWork(workId, {
    category: "book",
    source: "web",
    title: suggestion.title,
    authors: suggestion.authors,
    description: null,
    coverUrl: null,
    firstPublishYear: suggestion.year,
    isCustom: false,
    createdBy: null,
  });
  const edition = {
    isbn,
    coverUrl: null,
    language: null,
    publisher: suggestion.publisher,
    publishYear: suggestion.year,
  };
  await store.setIsbn(isbn, { workId, edition });
  logger.info("Web book confirmed", { isbn, uid: caller.uid });
  return { workId, work, edition };
}

/** Cover photos each user may have read per day. */
export const COVER_READ_QUOTA: Quota = { key: "coverRead", limit: 40, windowMs: 24 * 60 * 60 * 1000 };
/** A 5 MB photo is about 6.7 million base64 characters. */
const MAX_IMAGE_CHARS = 7_000_000;

export const readCoverSchema = z
  .object({
    image: z
      .string()
      .min(100)
      .max(MAX_IMAGE_CHARS)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/, "Send the photo as base64."),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  })
  .strict();

export type ReadCoverResult =
  | { status: "read"; book: CoverText }
  /** Gemini found no book title on the photo. */
  | { status: "unreadable" }
  /** Off, failed, or (`limit`) the caller used up today's reads. */
  | { status: "unavailable"; reason?: "limit" };

/**
 * Read the title, authors (and ISBN, if printed) off a photo of a book, to
 * fill in the type-it-in form. Nothing is stored.
 */
export async function readCover(deps: Deps, caller: Caller, data: unknown): Promise<ReadCoverResult> {
  const input = parseInput(readCoverSchema, data);
  if (!deps.readCover) return { status: "unavailable" };
  try {
    await consumeQuota(deps.db, caller.uid, COVER_READ_QUOTA, deps.now());
  } catch (err) {
    if (err instanceof HttpsError && err.code === "resource-exhausted")
      return { status: "unavailable", reason: "limit" };
    throw err;
  }
  try {
    const book = await deps.readCover(input.image, input.mimeType);
    logger.info("Cover read", { read: !!book });
    return book ? { status: "read", book } : { status: "unreadable" };
  } catch (err) {
    logger.warn("Cover reading failed", { error: String(err) });
    return { status: "unavailable" };
  }
}
