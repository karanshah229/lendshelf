import { useSyncExternalStore } from 'react';

import {
  currentPushEnv,
  notificationPermission,
  readDevice,
  subscribeDevice,
  webPushSupport,
  type WebPushSupport,
} from './device';

/** What Me → Notifications shows for this device. */
export type WebPushState = 'install-first' | 'unsupported' | 'denied' | 'off' | 'on';

export function webPushState(input: {
  support: WebPushSupport;
  permission: NotificationPermission | 'unsupported';
  registeredFor: string | null;
  off: boolean;
  uid: string | null;
}): WebPushState {
  if (input.support !== 'supported' || input.permission === 'unsupported') {
    return input.support === 'install-first' ? 'install-first' : 'unsupported';
  }
  if (input.permission === 'denied') return 'denied';
  const registered = !!input.uid && input.registeredFor === input.uid;
  return input.permission === 'granted' && registered && !input.off ? 'on' : 'off';
}

function subscribe(cb: () => void): () => void {
  const unsubscribe = subscribeDevice(cb);
  // Coming back from the browser's site settings may have changed the permission.
  document.addEventListener('visibilitychange', cb);
  window.addEventListener('focus', cb);
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', cb);
    window.removeEventListener('focus', cb);
  };
}

/** This device's push state for `uid`, live. */
export function useWebPushState(uid: string | null): WebPushState {
  const permission = useSyncExternalStore(
    subscribe,
    notificationPermission,
    () => 'unsupported' as const
  );
  const device = useSyncExternalStore(subscribe, readDevice, readDevice);
  return webPushState({
    support: webPushSupport(currentPushEnv()),
    permission,
    registeredFor: device.token ? (device.uid ?? null) : null,
    off: !!device.off,
    uid,
  });
}
