/**
 * What the shared core needs from the app it runs in. Each app (the Expo app, the web app)
 * calls `setPlatform` once, before anything from the core runs: see `src/platform-setup.ts`
 * and `apps/web/src/platform-setup.ts`.
 *
 *   setPlatform({ os: 'web', storage: localStorage, openUrl: async (u) => window.open(u), ... });
 */
import type { StateStorage } from 'zustand/middleware';

import type { CountryCode } from '../lib/phone';
import type { PushPermission } from '../lib/push-permission';

import type { ContactsPermission, DeviceContact } from './contacts-types';

export type { ContactsPermission, DeviceContact } from './contacts-types';

/**
 * An in-app route: a path such as `/browse/available`, or a route pattern with its params, as
 * Expo Router takes them. Phone and web use the same paths; `pathToUrl` turns either into a URL.
 *
 *   { pathname: '/loan/[loanId]', params: { loanId: 'abc', review: '1' } } → '/loan/abc?review=1'
 */
export type AppPath = string | { pathname: string; params?: Record<string, string> };

export function pathToUrl(path: AppPath): string {
  if (typeof path === 'string') return path;
  const rest = new URLSearchParams();
  const pathname = Object.entries(path.params ?? {}).reduce((p, [key, value]) => {
    if (p.includes(`[${key}]`)) return p.replace(`[${key}]`, encodeURIComponent(value));
    rest.set(key, value);
    return p;
  }, path.pathname);
  const query = rest.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export interface PushAdapter {
  supported: boolean;
  getPermissionState(): Promise<{ permission: PushPermission; canAskAgain: boolean }>;
  register(uid: string, opts?: { prompt?: boolean }): Promise<PushPermission>;
  unregister(uid: string): Promise<void>;
  forget(): void;
}

export interface ContactsAdapter {
  /** True when the device has an address book the app can read (phones). */
  hasAddressBook: boolean;
  deviceRegion(): CountryCode;
  getPermission(): Promise<ContactsPermission>;
  requestPermission(): Promise<ContactsPermission>;
  read(region?: CountryCode): Promise<DeviceContact[]>;
}

export interface Platform {
  os: 'android' | 'ios' | 'web';
  /** Android API level or iOS version; 0 on web. */
  osVersion: number | string;
  /** Where persisted stores keep their data (AsyncStorage on phones, localStorage on web). */
  storage: StateStorage;
  /** Opens a URL outside the app (WhatsApp, a book shop). Rejects when it can't. */
  openUrl(url: string): Promise<void>;
  /** Goes to an in-app path; `push` adds to history, `navigate` reuses a screen already open. */
  navigate(path: AppPath, how?: 'push' | 'navigate'): void;
  toast: { error(message: string): void; success(message: string): void };
  /** Shares the invite text (share sheet, or WhatsApp on web). False when nothing was shared. */
  shareText(text: string): Promise<boolean>;
  push: PushAdapter;
  contacts: ContactsAdapter;
}

// Kept on globalThis so that every copy of this module (a test's isolated module registry, a
// bundler that loads the package twice) sees the same platform.
const KEY = Symbol.for('lendshelf.platform');
const holder = globalThis as unknown as Record<symbol, Platform | undefined>;

export function setPlatform(platform: Platform): void {
  holder[KEY] = platform;
}

export function platform(): Platform {
  const current = holder[KEY];
  if (!current) throw new Error('setPlatform() must run before the shared core is used');
  return current;
}
