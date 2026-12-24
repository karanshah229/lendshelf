/**
 * Registers this browser for web push with Firebase Cloud Messaging and keeps its token on
 * `users/{uid}.webPushTokens` (newest last, at most 5). Loaded on first use: it pulls in
 * `firebase/messaging`. The backend sends data-only messages that `sw.ts` shows.
 */
import { arrayRemove, arrayUnion, db, doc, getDoc, updateDoc } from '@lendshelf/core/firebase';
import { getApp } from 'firebase/app';
import type { Messaging } from 'firebase/messaging';

import { nextWebTokens, notificationPermission, readDevice, writeDevice } from './device';

const SW_READY_TIMEOUT_MS = 10_000;

/** Our service worker (scope `/`). There is none in dev builds, so give up after a while. */
async function serviceWorker(): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('No service worker')), SW_READY_TIMEOUT_MS);
  });
  try {
    return await Promise.race([navigator.serviceWorker.ready, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

let messaging: Promise<Messaging | null> | undefined;

function getWebMessaging(): Promise<Messaging | null> {
  messaging ??= (async () => {
    const m = await import('firebase/messaging');
    if (!(await m.isSupported())) return null;
    return m.getMessaging(getApp());
  })();
  return messaging;
}

async function saveToken(uid: string, token: string): Promise<void> {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  const current: unknown = snap.data()?.webPushTokens;
  const next = nextWebTokens(Array.isArray(current) ? current : [], token);
  if (next === 'keep') return;
  await updateDoc(ref, { webPushTokens: next === 'union' ? arrayUnion(token) : next });
}

async function removeToken(uid: string, token: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { webPushTokens: arrayRemove(token) });
}

/**
 * Gets this device's FCM token and saves it for `uid`. Call only once permission is granted.
 * Returns false when this browser can't (no FCM support, no service worker).
 */
export async function syncWebPushToken(uid: string): Promise<boolean> {
  if (notificationPermission() !== 'granted') return false;
  const m = await getWebMessaging();
  if (!m) return false;
  const { getToken } = await import('firebase/messaging');
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  const token = await getToken(m, {
    serviceWorkerRegistration: await serviceWorker(),
    ...(vapidKey ? { vapidKey } : {}),
  });
  if (!token) return false;
  const before = readDevice();
  // Tokens rotate, and another user may have signed in on this device: drop the stale one.
  if (before.token && before.uid && (before.token !== token || before.uid !== uid)) {
    await removeToken(before.uid, before.token).catch(() => undefined);
  }
  await saveToken(uid, token);
  writeDevice({ uid, token });
  return true;
}

/** Removes this device's token from `uid` and deletes it at FCM. `off` keeps it off on restart. */
export async function removeWebPushToken(uid: string, { off }: { off: boolean }): Promise<void> {
  const { token, uid: owner } = readDevice();
  writeDevice(off ? { off: true } : {});
  if (token && owner === uid) await removeToken(uid, token).catch(() => undefined);
  const m = await getWebMessaging().catch(() => null);
  if (m) {
    const { deleteToken } = await import('firebase/messaging');
    await deleteToken(m).catch(() => undefined);
  }
}
