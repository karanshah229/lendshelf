/**
 * A platform for tests: in-memory storage and no-op side effects. Jest installs it before every
 * test file (see `jest.setup.ts`); a test can replace parts with `setPlatform({ ...fakePlatform(), ... })`.
 */
import type { StateStorage } from 'zustand/middleware';

import type { Platform } from './index';

export function memoryStorage(data = new Map<string, string>()): StateStorage {
  return {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
  };
}

export function fakePlatform(): Platform {
  return {
    os: 'android',
    osVersion: 34,
    storage: memoryStorage(),
    openUrl: async () => {},
    navigate: () => {},
    toast: { error: () => {}, success: () => {} },
    shareText: async () => true,
    push: {
      supported: false,
      getPermissionState: async () => ({ permission: 'unsupported', canAskAgain: false }),
      register: async () => 'unsupported',
      unregister: async () => {},
      forget: () => {},
    },
    contacts: {
      hasAddressBook: false,
      deviceRegion: () => 'IN',
      getPermission: async () => 'granted',
      requestPermission: async () => 'granted',
      read: async () => [],
    },
  };
}
