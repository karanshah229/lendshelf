/// <reference lib="webworker" />
/**
 * LendShelf's service worker, built by vite-plugin-pwa (injectManifest) to /sw.js.
 *
 *   - Precaches the built app (JS, CSS, fonts, icons, .wasm), so it opens offline.
 *   - Page loads: network first, the precached index.html after a short wait or offline.
 *   - Book covers: cache first, 300 images for 30 days.
 *   - Nothing else is touched: Firestore, Auth, Functions and reCAPTCHA go straight to the
 *     network (see sw-routes.ts).
 *   - A new version waits until the page asks it to take over (the "new version" toast).
 *   - Shows web pushes and opens their page on a tap (see sw-push.ts).
 */
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import type { RouteHandlerCallbackOptions } from 'workbox-core/types';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';

import {
  COVER_CACHE,
  isAppNavigation,
  isCacheableCover,
  isCoverImage,
  NAVIGATION_TIMEOUT_MS,
  withoutManifest,
} from './sw-routes';
import { hrefFromNotification, notificationFor } from './sw-push';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: (string | { url: string; revision: string | null })[];
};

/** The page asked the waiting version to take over (Reload in the update toast). */
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});
clientsClaim();

// ---------- Page loads ----------
// Registered before the precache route, so "/" is network first too.

const appShell = () => matchPrecache('/index.html');

async function openPage({ request }: RouteHandlerCallbackOptions): Promise<Response> {
  const network = fetch(request);
  // A failure after the cached app was served is expected offline, not an error.
  network.catch(() => undefined);
  // Wait for the network a little, then open the cached app; a late answer is dropped.
  const timeout = new Promise<'timeout'>((resolve) => {
    setTimeout(() => resolve('timeout'), NAVIGATION_TIMEOUT_MS);
  });
  try {
    const first = await Promise.race([network, timeout]);
    if (first !== 'timeout') return first;
    return (await appShell()) ?? (await network);
  } catch {
    return (await appShell()) ?? Response.error();
  }
}

registerRoute(({ request, url }) => isAppNavigation(request, url, self.location.origin), openPage);

// ---------- The built app ----------

precacheAndRoute(withoutManifest(self.__WB_MANIFEST));
cleanupOutdatedCaches();

// ---------- Book covers ----------

registerRoute(
  ({ request, url }) => isCoverImage(request, url),
  new CacheFirst({
    cacheName: COVER_CACHE.name,
    plugins: [
      { cacheWillUpdate: async ({ response }) => (isCacheableCover(response) ? response : null) },
      new ExpirationPlugin({
        maxEntries: COVER_CACHE.maxEntries,
        maxAgeSeconds: COVER_CACHE.maxAgeSeconds,
        // Opaque images count large against the quota; drop covers rather than fail.
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// ---------- Push notifications ----------
// The backend sends FCM data-only messages, so this worker shows them (no Firebase SDK here).

self.addEventListener('push', (event) => {
  let payload: unknown = null;
  try {
    payload = event.data?.json();
  } catch {
    payload = null;
  }
  const { title, options, badge } = notificationFor(payload);
  const nav = self.navigator as WorkerNavigator & { setAppBadge?: (n?: number) => Promise<void> };
  const shown = self.registration.showNotification(title, options);
  const badged = badge === null ? undefined : nav.setAppBadge?.(badge).catch(() => undefined);
  event.waitUntil(Promise.all([shown, badged]));
});

/**
 * Opens the notification's page: in an open LendShelf window if there is one (it navigates
 * there and comes to the front), otherwise in a new one. Matches `launch_handler: focus-existing`.
 */
async function openFromNotification(href: string): Promise<void> {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const existing = windows.find((c) => new URL(c.url).origin === self.location.origin);
  if (existing) {
    const focused = await existing.focus().catch(() => existing);
    const navigated = await focused.navigate(href).catch(() => null);
    if (navigated) return;
    // An uncontrolled window can't be navigated from here; open a fresh one instead.
  }
  await self.clients.openWindow(href);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const href = hrefFromNotification(event.notification.data, self.location.origin);
  event.waitUntil(openFromNotification(href));
});
