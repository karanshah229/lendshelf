/**
 * Which requests the service worker (sw.ts) handles. Kept apart from the worker so it can be
 * tested; everything here is plain URL checks.
 *
 * The worker answers only two kinds of request:
 *   - page loads on our own origin (network first, the cached app when offline), and
 *   - book cover images (cache first).
 * Everything else goes straight to the network, untouched.
 */

/**
 * Never handled, whatever else matches: Firestore, Auth, Cloud Functions, reCAPTCHA and the
 * Firebase Hosting reserved paths. They keep their own state; a cached answer breaks sign-in
 * and live data.
 */
const NEVER_HOSTS = new Set([
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'www.google.com',
  'www.recaptcha.net',
]);
const NEVER_HOST_SUFFIXES = ['.cloudfunctions.net', '.run.app', '.gstatic.com', '.firebaseapp.com'];

export function isNeverHandled(url: URL): boolean {
  const host = url.hostname;
  if (NEVER_HOSTS.has(host) || host === 'gstatic.com') return true;
  if (NEVER_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;
  // reCAPTCHA on any host, and Firebase Hosting's own pages (/__/auth/handler,
  // /__/firebase/init.json) on ours.
  return url.pathname.startsWith('/recaptcha/') || url.pathname.startsWith('/__/');
}

/** A page load (address bar, link, home screen icon) on our own origin. */
export function isAppNavigation(
  request: Pick<Request, 'mode' | 'method'>,
  url: URL,
  origin: string
): boolean {
  if (request.mode !== 'navigate' || request.method !== 'GET') return false;
  if (isNeverHandled(url)) return false;
  return url.origin === origin;
}

const COVER_HOSTS = new Set(['covers.openlibrary.org', 'books.google.com']);

/** A book cover from Open Library, Google Books or our Firebase Storage bucket. */
export function isCoverImage(request: Pick<Request, 'method'>, url: URL): boolean {
  if (request.method !== 'GET' || url.protocol !== 'https:' || isNeverHandled(url)) return false;
  const host = url.hostname;
  if (COVER_HOSTS.has(host) || host.endsWith('.googleusercontent.com')) return true;
  // Storage serves file contents with ?alt=media; without it, the SDK's metadata (never cached).
  return host === 'firebasestorage.googleapis.com' && url.searchParams.get('alt') === 'media';
}

/** Covers kept: how many, and for how long. */
export const COVER_CACHE = {
  name: 'lendshelf-covers',
  maxEntries: 300,
  maxAgeSeconds: 30 * 24 * 60 * 60,
} as const;

/** How long a page load waits for the network before opening the cached app. */
export const NAVIGATION_TIMEOUT_MS = 3000;

/**
 * Cover responses worth keeping: 200, and 0 for an image loaded without CORS (an "opaque"
 * response, whose status can't be read).
 */
export function isCacheableCover(response: Pick<Response, 'status'>): boolean {
  return response.status === 200 || response.status === 0;
}

type PrecacheEntry = string | { url: string; revision: string | null };

/**
 * The precache list without the web app manifest. Chrome reads the manifest when it installs
 * the app (and builds the Android WebAPK from it); served from the precache it could be an old
 * one, e.g. without the shortcuts, until the next service worker update. From the network it's
 * always current (Hosting serves it with no-cache).
 */
export function withoutManifest(entries: readonly PrecacheEntry[]): PrecacheEntry[] {
  return entries.filter((e) => (typeof e === 'string' ? e : e.url) !== 'manifest.webmanifest');
}
