/**
 * Installing LendShelf as an app: Chrome's install prompt where the browser offers one, the
 * steps to follow where it doesn't (Safari and the other iPhone browsers, Firefox on Android).
 *
 * `listenForInstall()` runs at start-up (main.tsx), because Chrome fires `beforeinstallprompt`
 * once, early, possibly before any page that shows an install button has loaded.
 */
import { useSyncExternalStore } from 'react';

/** Chrome, Edge and Samsung Internet's install prompt event (not in the DOM typings). */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform =
  /** Safari on iPhone or iPad: Share → Add to Home Screen. */
  | 'ios-safari'
  /** Chrome, Firefox or Edge on iPhone: they can Add to Home Screen from their Share menu too. */
  | 'ios-other'
  /** Android with the browser's install prompt ready (Chrome, Samsung Internet, Edge). */
  | 'android-prompt'
  /** Android without a prompt (Firefox, or Chrome before it offers one): the browser's menu. */
  | 'android-manual'
  /** A computer with the install prompt ready (Chrome, Edge). */
  | 'desktop-prompt'
  /** In-app browsers, and computers without a prompt (Safari, Firefox). */
  | 'unsupported';

interface InstallState {
  prompt: BeforeInstallPromptEvent | null;
  installedNow: boolean;
}

let state: InstallState = { prompt: null, installedNow: false };
const listeners = new Set<() => void>();

function setState(next: Partial<InstallState>): void {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

let listening = false;

/** Starts catching the install prompt and the "installed" event. Safe to call more than once. */
export function listenForInstall(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep Chrome's own mini-infobar away; our button and banner offer it instead.
    e.preventDefault();
    setState({ prompt: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => setState({ prompt: null, installedNow: true }));
}

/** For tests: forget the prompt and the listeners' effect. */
export function resetInstallState(): void {
  state = { prompt: null, installedNow: false };
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Running as the installed app (from the home screen), not in a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
  );
}

const IOS_DEVICES = ['iPhone', 'iPad', 'iPod'];
/** Tokens the other iPhone browsers add to Safari's user agent. */
const IOS_OTHER_BROWSERS = ['CriOS', 'FxiOS', 'EdgiOS', 'OPiOS', 'OPT/', 'YaBrowser', 'DuckDuckGo'];

export interface DeviceInfo {
  userAgent: string;
  /** iPadOS says "Macintosh"; only touch tells it apart from a Mac. */
  maxTouchPoints: number;
}

export function isIos({ userAgent, maxTouchPoints }: DeviceInfo): boolean {
  if (IOS_DEVICES.some((d) => userAgent.includes(d))) return true;
  return userAgent.includes('Macintosh') && maxTouchPoints > 1;
}

export function isAndroid({ userAgent }: DeviceInfo): boolean {
  return userAgent.includes('Android');
}

/** Which install steps fit this browser. */
export function installPlatform(device: DeviceInfo, canPrompt: boolean): InstallPlatform {
  const ua = device.userAgent;
  if (isIos(device)) {
    if (IOS_OTHER_BROWSERS.some((b) => ua.includes(b))) return 'ios-other';
    // In-app browsers (WhatsApp, Instagram…) leave "Safari" out and can't add to the home screen.
    return ua.includes('Safari') ? 'ios-safari' : 'unsupported';
  }
  if (isAndroid(device)) {
    if (canPrompt) return 'android-prompt';
    // Android WebViews (in-app browsers) say "; wv)"; they can't install.
    return ua.includes('; wv)') ? 'unsupported' : 'android-manual';
  }
  return canPrompt ? 'desktop-prompt' : 'unsupported';
}

function currentDevice(): DeviceInfo {
  return { userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0 };
}

const getSnapshot = () => state;

export interface Install {
  platform: InstallPlatform;
  /** A phone or tablet (iPhone, iPad, Android), whatever the browser. */
  isPhone: boolean;
  /** Running installed, or installed from this tab just now. */
  installed: boolean;
  /** The browser's own install prompt can be shown (`prompt()`). */
  canPrompt: boolean;
  /** Shows the browser's install prompt; true if the user accepted. */
  prompt(): Promise<boolean>;
}

export function useInstall(): Install {
  const { prompt: event, installedNow } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const device = currentDevice();
  const canPrompt = event !== null;
  return {
    platform: installPlatform(device, canPrompt),
    isPhone: isIos(device) || isAndroid(device),
    installed: installedNow || isStandalone(),
    canPrompt,
    prompt: async () => {
      if (!event) return false;
      // A prompt can be shown once; Chrome fires a new event if it can offer it again.
      setState({ prompt: null });
      await event.prompt();
      const { outcome } = await event.userChoice;
      return outcome === 'accepted';
    },
  };
}
