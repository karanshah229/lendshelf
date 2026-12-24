/**
 * Web push on this device, without Firebase: whether the browser can do it, the permission,
 * and which token this device registered for which user (kept in localStorage). Imported by
 * `platform-setup.ts`, so it must stay free of side effects and heavy imports.
 */

/** Most web tokens kept per user, newest last. Matches the Firestore rules and the backend. */
export const MAX_WEB_PUSH_TOKENS = 5;
const KEY = 'lendshelf.webPush';

/**
 * - `supported`: the browser has the Push and Notification APIs.
 * - `install-first`: an iPhone or iPad browser tab; push works only in the installed app.
 * - `unsupported`: any other browser without them.
 */
export type WebPushSupport = 'supported' | 'install-first' | 'unsupported';

export interface PushEnv {
  hasPush: boolean;
  ios: boolean;
}

export function webPushSupport({ hasPush, ios }: PushEnv): WebPushSupport {
  if (hasPush) return 'supported';
  return ios ? 'install-first' : 'unsupported';
}

const IOS_DEVICES = ['iPhone', 'iPad', 'iPod'];

export function currentPushEnv(): PushEnv {
  if (typeof window === 'undefined') return { hasPush: false, ios: false };
  const ua = navigator.userAgent;
  const ios =
    IOS_DEVICES.some((d) => ua.includes(d)) ||
    (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  const hasPush =
    'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
  return { hasPush, ios };
}

/** The browser's permission, or `unsupported` without the Notification API. */
export type WebPermission = NotificationPermission | 'unsupported';

export function notificationPermission(): WebPermission {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

/** What this device registered: the token, for whom, and whether the user turned it off here. */
export interface DeviceRecord {
  uid?: string;
  token?: string;
  /** Turned off in Me on this device: the silent re-registration on start leaves it off. */
  off?: boolean;
}

const listeners = new Set<() => void>();

export function subscribeDevice(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

let cachedRaw: string | null | undefined;
let cached: DeviceRecord = {};

export function readDevice(): DeviceRecord {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return {};
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    cached = parsed && typeof parsed === 'object' ? (parsed as DeviceRecord) : {};
  } catch {
    cached = {};
  }
  return cached;
}

export function writeDevice(record: DeviceRecord): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    // Private mode without storage: the token is re-checked on the next start anyway.
  }
  listeners.forEach((l) => l());
}

/**
 * How to add `token` to the stored list (newest last, at most 5): nothing if it's there,
 * `union` (arrayUnion) while there's room, otherwise the trimmed list to write.
 */
export function nextWebTokens(
  current: readonly unknown[],
  token: string
): 'keep' | 'union' | string[] {
  const kept = current.filter((t): t is string => typeof t === 'string');
  if (kept.includes(token))
    return kept.length <= MAX_WEB_PUSH_TOKENS ? 'keep' : kept.slice(-MAX_WEB_PUSH_TOKENS);
  if (kept.length < MAX_WEB_PUSH_TOKENS) return 'union';
  return [...kept, token].slice(-MAX_WEB_PUSH_TOKENS);
}

/** Notify listeners after a permission change (the browser fires no event everywhere). */
export function notifyDeviceChanged(): void {
  listeners.forEach((l) => l());
}
