/**
 * The core's `PushAdapter` for the browser (see `@lendshelf/core/platform`). It asks for
 * permission synchronously inside the tap (Safari needs that), then loads `web-push.ts`.
 */
import type { PushAdapter } from '@lendshelf/core/platform';
import type { PushPermission } from '@lendshelf/core/lib/push-permission';

import {
  currentPushEnv,
  notificationPermission,
  notifyDeviceChanged,
  readDevice,
  writeDevice,
  type WebPermission,
} from './device';

export function toPushPermission(p: WebPermission): PushPermission {
  if (p === 'default') return 'undetermined';
  return p;
}

const load = () => import('./web-push');

/**
 * `prompt: true` is a tap on "Turn on": it shows the browser's dialog if needed and clears an
 * earlier "off". `prompt: false` (app start) only refreshes the token when already allowed and
 * not turned off here.
 */
export async function registerWebPush(
  uid: string,
  { prompt = false }: { prompt?: boolean } = {}
): Promise<PushPermission> {
  if (!currentPushEnv().hasPush) return 'unsupported';
  // First, before any await: the browser shows its dialog only during the tap.
  const asked =
    prompt && Notification.permission === 'default' ? Notification.requestPermission() : null;
  if (asked) {
    await asked;
    notifyDeviceChanged();
  }
  const permission = notificationPermission();
  if (permission !== 'granted') return toPushPermission(permission);
  if (prompt) writeDevice({ ...readDevice(), off: false });
  else if (readDevice().off) return 'granted';
  try {
    const ok = await (await load()).syncWebPushToken(uid);
    if (!ok && prompt) throw new Error('This browser couldn’t turn on notifications.');
  } catch (e) {
    if (prompt) throw e;
    // Silent refresh on start: try again next time.
  }
  return 'granted';
}

export const webPushAdapter: PushAdapter = {
  supported: currentPushEnv().hasPush,
  getPermissionState: async () => {
    const permission = notificationPermission();
    return { permission: toPushPermission(permission), canAskAgain: permission === 'default' };
  },
  register: (uid, opts) => registerWebPush(uid, opts),
  unregister: async (uid) => {
    if (!readDevice().token) return;
    await (await load()).removeWebPushToken(uid, { off: false });
  },
  forget: () => writeDevice({}),
};
