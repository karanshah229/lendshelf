/**
 * Registers the service worker (production builds only; never in dev or tests) and offers a
 * new version with a toast instead of reloading on its own: an installed app stays open for
 * days, and a silent reload could drop a half-filled form.
 */
import { Workbox } from 'workbox-window';

import { toast } from '@/lib/toast';

const HOUR_MS = 60 * 60 * 1000;
export const UPDATE_TOAST_ID = 'lendshelf-update';

/** "A new version of LendShelf is ready" with Reload; stays until used or closed. */
export function showUpdateToast(reload: () => void): void {
  toast('A new version of LendShelf is ready', {
    id: UPDATE_TOAST_ID,
    duration: Infinity,
    action: { label: 'Reload', onClick: () => reload() },
  });
}

/** The parts of Workbox used here, so tests can pass a fake. */
export interface WorkboxLike {
  addEventListener(type: 'waiting' | 'controlling', listener: () => void): void;
  messageSkipWaiting(): void;
  register(): Promise<ServiceWorkerRegistration | undefined>;
}

export interface RegisterOptions {
  /** Defaults to production builds with service worker support. */
  enabled?: boolean;
  createWorkbox?: () => WorkboxLike;
  onUpdateReady?: (reload: () => void) => void;
  reloadPage?: () => void;
}

/**
 * Registers /sw.js. When a new version is waiting, shows the update toast; Reload tells it to
 * take over and reloads the page once it has. Also looks for a new version every hour and
 * whenever the app comes back to the foreground (phones keep installed apps alive for days).
 */
export async function registerServiceWorker({
  enabled = import.meta.env.PROD && 'serviceWorker' in navigator,
  createWorkbox = () => new Workbox('/sw.js', { scope: '/' }),
  onUpdateReady = showUpdateToast,
  reloadPage = () => window.location.reload(),
}: RegisterOptions = {}): Promise<void> {
  if (!enabled) return;
  const wb = createWorkbox();
  wb.addEventListener('waiting', () => {
    onUpdateReady(() => {
      wb.addEventListener('controlling', () => reloadPage());
      wb.messageSkipWaiting();
    });
  });

  let registration: ServiceWorkerRegistration | undefined;
  try {
    registration = await wb.register();
  } catch {
    return; // Blocked (private mode, storage off): the site works as a plain web page.
  }
  if (!registration) return;
  const reg = registration;
  const check = () => {
    // Offline, or the worker file is mid-deploy: try again next time.
    reg.update().catch(() => undefined);
  };
  setInterval(check, HOUR_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}
