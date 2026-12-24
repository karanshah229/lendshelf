/**
 * Runtime dependencies for handlers. Production code uses `defaultDeps()`;
 * tests build their own with fakes (push sender, clock, fetch).
 */
import { getApps, initializeApp, type App } from "firebase-admin/app";
import type { Auth } from "firebase-admin/auth";
import { FieldValue, getFirestore, initializeFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import type { FetchLike } from "./books.js";
import { GOOGLE_BOOKS_API_KEY_SECRET } from "./google-books-key.js";
import type { CoverText } from "./cover-read.js";
import type { GenerateContent } from "./gemini.js";
import type { WebSuggestion } from "./web-lookup.js";
import {
  createPushSender,
  EXPO_ACCESS_TOKEN_SECRET,
  expoTransport,
  fakeMulticastMessaging,
  fcmTransport,
  type MulticastMessaging,
  type PushSender,
  type PushTokens,
} from "./push.js";
import { COL, type UserDoc } from "../model.js";

export interface Deps {
  db: Firestore;
  auth: Auth;
  now: () => Date;
  push: PushSender;
  fetch: FetchLike;
  /** Google Books API key; unset when the secret isn't bound (tests, emulator). */
  googleBooksKey?: string;
  /** Web search for an ISBN; unset when web lookup is off (USE_WEB_LOOKUP). */
  webLookup?: (isbn13: string) => Promise<WebSuggestion | null>;
  /** Read a book's details from a photo (base64); unset when cover reading is off (USE_COVER_READING). */
  readCover?: (image: string, mimeType: string) => Promise<CoverText | null>;
  /** Delete everything under `covers/{uid}/` in Cloud Storage. */
  deleteUserFiles: (uid: string) => Promise<void>;
}

export interface Caller {
  uid: string;
  /** `phone_number` claim from the ID token, if present. */
  phone: string | null;
}

export function adminApp(): App {
  return getApps()[0] ?? initializeApp();
}

/**
 * Test support: true only inside the throwaway Functions emulator that the
 * backend test scripts start (`--project demo-lendshelf`). FUNCTIONS_EMULATOR
 * is set only by the emulator, and `demo-*` project ids can't exist in Cloud,
 * so this is always false on a real project.
 */
export const isTestEmulator = (): boolean =>
  process.env.FUNCTIONS_EMULATOR === "true" && (process.env.GCLOUD_PROJECT ?? "").startsWith("demo-");

/** Reads Expo push tokens from `users/{uid}.pushTokens` and web ones from `webPushTokens`. */
export function firestoreTokenLookup(db: Firestore) {
  return async (uids: string[]): Promise<PushTokens> => {
    if (uids.length === 0) return { expo: [], web: [] };
    const snaps = await db.getAll(...uids.map((u) => db.collection(COL.users).doc(u)));
    const users = snaps.map((s) => s.data() as Partial<UserDoc> | undefined);
    const list = (v: unknown): string[] => (Array.isArray(v) ? v : []);
    return {
      expo: users.flatMap((u) => list(u?.pushTokens)),
      web: users.flatMap((u) => list(u?.webPushTokens)),
    };
  };
}

/**
 * Removes push tokens reported as dead from every user that holds them:
 * Expo tokens from `pushTokens`, or web (FCM) tokens from `webPushTokens`.
 */
export function firestoreTokenRemover(db: Firestore, field: "pushTokens" | "webPushTokens" = "pushTokens") {
  return async (tokens: string[]): Promise<void> => {
    for (const token of tokens) {
      const holders = await db.collection(COL.users).where(field, "array-contains", token).get();
      await Promise.all(holders.docs.map((d) => d.ref.update({ [field]: FieldValue.arrayRemove(token) })));
    }
    logger.info("Removed unregistered push tokens", { field, count: tokens.length });
  };
}

/**
 * The Admin SDK's FCM client, required on first send (most cold starts never
 * push). Any Functions emulator gets a fake that sends nothing.
 */
function lazyMessaging(app: App): MulticastMessaging {
  if (process.env.FUNCTIONS_EMULATOR === "true") return fakeMulticastMessaging;
  let real: MulticastMessaging | undefined;
  return {
    sendEachForMulticast: (m) => {
      real ??= (require("firebase-admin/messaging") as typeof import("firebase-admin/messaging")).getMessaging(app);
      return real.sendEachForMulticast(m);
    },
  };
}

/** Test support: in the test emulator every push is recorded in `_testPushes` for the integration tests. */
export function firestorePushRecorder(db: Firestore) {
  return async (r: {
    uids: string[];
    message: { title: string; body: string; data?: Record<string, string> };
    tokenCount: number;
    webTokenCount?: number;
  }) => {
    await db.collection(COL.testPushes).add({
      uids: r.uids,
      title: r.message.title,
      body: r.message.body,
      data: r.message.data ?? {},
      tokenCount: r.tokenCount,
      webTokenCount: r.webTokenCount ?? 0,
      createdAt: FieldValue.serverTimestamp(),
    });
  };
}

/**
 * Firestore over REST (HTTP/1.1) instead of gRPC, so a cold start skips the
 * gRPC channel and protobuf set-up. The SDK switches to gRPC by itself if a
 * call ever needs streaming (handlers use none). Falls back to the existing
 * instance if something already initialised Firestore on this app.
 *
 * Against the emulator it stays on gRPC: the REST client still asks Google for an
 * access token there, which fails wherever no Google credentials exist (CI).
 */
function restFirestore(app: App): Firestore {
  if (process.env.FIRESTORE_EMULATOR_HOST) return getFirestore(app);
  try {
    return initializeFirestore(app, { preferRest: true });
  } catch {
    return getFirestore(app);
  }
}

let gemini: GenerateContent | undefined;
/** Gemini on Vertex AI in this project, built on first use. */
function geminiFor(project: string): GenerateContent {
  gemini ??= (require("./gemini.js") as typeof import("./gemini.js")).vertexGenerate(project);
  return gemini;
}

const gcpProject = () => process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;

/** Only where USE_WEB_LOOKUP=true (functions/.env.*). */
function webLookupFromEnv(): Deps["webLookup"] {
  const project = gcpProject();
  if (process.env.USE_WEB_LOOKUP !== "true" || !project) return undefined;
  return (isbn13) => {
    const web = require("./web-lookup.js") as typeof import("./web-lookup.js");
    return web.findBookOnWeb(isbn13, geminiFor(project));
  };
}

/** Only where USE_COVER_READING=true (functions/.env.*). */
function readCoverFromEnv(): Deps["readCover"] {
  const project = gcpProject();
  if (process.env.USE_COVER_READING !== "true" || !project) return undefined;
  return (image, mimeType) => {
    const cover = require("./cover-read.js") as typeof import("./cover-read.js");
    return cover.readCoverText(image, mimeType, geminiFor(project));
  };
}

let cached: Deps | null = null;

/**
 * Built on first use, once per instance. firebase-admin/auth and /storage are
 * required lazily: most functions never use them, and loading them adds to
 * every cold start.
 */
export function defaultDeps(): Deps {
  if (cached) return cached;
  const app = adminApp();
  const db = restFirestore(app);
  const fetchImpl = globalThis.fetch.bind(globalThis);
  let auth: Auth | undefined;
  cached = {
    db,
    get auth() {
      auth ??= (require("firebase-admin/auth") as typeof import("firebase-admin/auth")).getAuth(app);
      return auth;
    },
    now: () => new Date(),
    fetch: fetchImpl as unknown as FetchLike,
    googleBooksKey: process.env[GOOGLE_BOOKS_API_KEY_SECRET]?.trim() || undefined,
    webLookup: webLookupFromEnv(),
    readCover: readCoverFromEnv(),
    push: createPushSender({
      getTokens: firestoreTokenLookup(db),
      // Set only when the EXPO_ACCESS_TOKEN secret is bound (USE_EXPO_ACCESS_TOKEN=true).
      transport: expoTransport(fetchImpl, { accessToken: process.env[EXPO_ACCESS_TOKEN_SECRET] || undefined }),
      emulator: isTestEmulator(),
      recorder: firestorePushRecorder(db),
      removeTokens: firestoreTokenRemover(db),
      webTransport: fcmTransport(lazyMessaging(app)),
      removeWebTokens: firestoreTokenRemover(db, "webPushTokens"),
    }),
    deleteUserFiles: async (uid) => {
      try {
        const { getStorage } = require("firebase-admin/storage") as typeof import("firebase-admin/storage");
        await getStorage(app)
          .bucket()
          .deleteFiles({ prefix: `covers/${uid}/` });
      } catch (err) {
        logger.warn("Deleting cover photos failed", { uid, error: String(err) });
      }
    },
  };
  return cached;
}

export const ts = (d: Date): Timestamp => Timestamp.fromDate(d);
