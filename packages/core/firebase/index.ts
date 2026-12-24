/**
 * Firebase for the web build (Firebase JS SDK, modular API).
 * The native build resolves `index.native.ts` instead; both files export the same surface.
 * App code must import from `@/lib/firebase` only.
 */
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged as fbOnAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getDownloadURL, getStorage, ref as storageRef, uploadBytes } from 'firebase/storage';

import { appEnv, FUNCTIONS_REGION, requireWebFirebaseConfig } from './config';
import type { AuthUser, CallableFn, PhoneSignIn, Unsubscribe } from './types';

export type { AuthUser, CallableFn, PhoneSignIn, Unsubscribe } from './types';

export {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const app = getApps().length ? getApp() : initializeApp(requireWebFirebaseConfig());

const auth = getAuth(app);
export const db = createFirestore();
const functions = getFunctions(app, FUNCTIONS_REGION);
const storage = getStorage(app);

/**
 * Firestore with its cache in IndexedDB, shared by every open tab, so books and loans show
 * offline and edits made offline sync on reconnect. Without IndexedDB (some private windows,
 * old Safari) it keeps the cache in memory, as before. If the module runs twice (hot reload),
 * the instance made the first time is reused.
 */
function createFirestore(): Firestore {
  if (typeof indexedDB === 'undefined') return getFirestore(app);
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    return getFirestore(app);
  }
}

function toAuthUser(user: User): AuthUser {
  return { uid: user.uid, phoneNumber: user.phoneNumber };
}

// ---------- Auth ----------

let recaptcha: RecaptchaVerifier | null = null;

/**
 * A fresh invisible verifier per attempt: a verifier that has already produced a token
 * never resolves again (a second sign-in after sign-out would hang).
 */
const RECAPTCHA_ID = 'lendshelf-recaptcha';

/** Removes the verifier and its badge (bottom right), so it doesn't sit on top of the app. */
function clearRecaptcha(): void {
  try {
    recaptcha?.clear();
  } catch {
    // Already cleared.
  }
  recaptcha = null;
  document.getElementById(RECAPTCHA_ID)?.remove();
}

function freshRecaptchaVerifier(): RecaptchaVerifier {
  clearRecaptcha();
  const id = RECAPTCHA_ID;
  const container = document.createElement('div');
  container.id = id;
  document.body.appendChild(container);
  recaptcha = new RecaptchaVerifier(auth, container, { size: 'invisible' });
  return recaptcha;
}

/**
 * True only for the automated web checks (`npm run a11y:web`): a dev build on localhost whose
 * browser the script has flagged. Firebase's invisible reCAPTCHA challenges an automated browser,
 * and Firebase can skip app verification for its fictional test numbers only (real numbers then
 * fail), so a person signing in on localhost is not affected.
 */
function automatedTestSignIn(): boolean {
  if (appEnv().appEnv !== 'dev' || typeof window === 'undefined') return false;
  if (!['localhost', '127.0.0.1'].includes(window.location.hostname)) return false;
  try {
    return window.localStorage.getItem('lendshelf.testSignIn') === '1';
  } catch {
    return false;
  }
}

/** Sends an SMS code to `phone` (E.164). Resolve the returned handle with the code. */
export async function startPhoneSignIn(phone: string): Promise<PhoneSignIn> {
  if (automatedTestSignIn()) auth.settings.appVerificationDisabledForTesting = true;
  const confirmation = await signInWithPhoneNumber(auth, phone, freshRecaptchaVerifier());
  return {
    async confirm(code: string) {
      const cred = await confirmation.confirm(code);
      // Signed in: the badge has no further use and would cover the app's buttons.
      clearRecaptcha();
      return toAuthUser(cred.user);
    },
  };
}

export function signOut(): Promise<void> {
  return fbSignOut(auth);
}

export function onAuthStateChanged(cb: (user: AuthUser | null) => void): Unsubscribe {
  return fbOnAuthStateChanged(auth, (user) => cb(user ? toAuthUser(user) : null));
}

export function getCurrentUser(): AuthUser | null {
  return auth.currentUser ? toAuthUser(auth.currentUser) : null;
}

// ---------- Functions ----------

/** Typed callable Cloud Function in region `asia-south1`. */
export function callable<TReq, TRes>(name: string): CallableFn<TReq, TRes> {
  const fn = httpsCallable<TReq, TRes>(functions, name);
  return async (data: TReq) => (await fn(data)).data;
}

// ---------- Storage ----------

/**
 * Uploads a local file (a `blob:`/`data:`/`file:` URI from an image picker) to `path`
 * and returns its download URL.
 */
export async function uploadFile(
  path: string,
  localUri: string,
  contentType?: string
): Promise<string> {
  const blob = await (await fetch(localUri)).blob();
  const r = storageRef(storage, path);
  await uploadBytes(r, blob, contentType ? { contentType } : undefined);
  return getDownloadURL(r);
}
