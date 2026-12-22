/**
 * Hands the shared core what it needs from the Expo app. Loaded first by `index.ts`, before
 * Expo Router loads any screen, so every store and the Firebase client find it in place.
 *
 * Only modules with no side effects are imported up front. The app modules behind push,
 * contacts, toasts and sharing are loaded on first use, because some of them import persisted
 * stores, which must not load before `setPlatform` has run.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { Linking, Platform } from 'react-native';

import { setAppEnv, type WebFirebaseConfig } from '@lendshelf/core/firebase/config';
import { setPlatform } from '@lendshelf/core/platform';

function lazy<T>(load: () => T): () => T {
  let loaded: T | undefined;
  return () => (loaded ??= load());
}

const push = lazy(() => require('@/lib/push') as typeof import('@/lib/push'));
const contacts = lazy(() => require('@/lib/contacts') as typeof import('@/lib/contacts'));
const toasts = lazy(() => require('@/lib/toast') as typeof import('@/lib/toast'));
const share = lazy(
  () => require('@/features/invite/share-invite') as typeof import('@/features/invite/share-invite')
);

const native = Platform.OS !== 'web';

setAppEnv({
  appEnv: Constants.expoConfig?.extra?.appEnv ?? 'dev',
  firebaseWeb:
    (Constants.expoConfig?.extra?.firebaseWeb as WebFirebaseConfig | null | undefined) ?? null,
});

setPlatform({
  os: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
  osVersion: Platform.Version,
  storage: AsyncStorage,
  openUrl: async (url) => {
    await Linking.openURL(url);
  },
  navigate: (path, how = 'push') =>
    how === 'push' ? router.push(path as Href) : router.navigate(path as Href),
  toast: {
    error: (message) => void toasts().toast.error(message),
    success: (message) => void toasts().toast.success(message),
  },
  shareText: (text) => share().shareInviteText(text),
  push: {
    supported: native,
    getPermissionState: () => push().getPushPermissionState(),
    register: (uid, opts) => push().registerForPush(uid, opts),
    unregister: (uid) => push().unregisterPush(uid),
    forget: () => push().forgetPushRegistration(),
  },
  contacts: {
    hasAddressBook: native,
    deviceRegion: () => contacts().deviceRegion(),
    getPermission: () => contacts().getContactsPermission(),
    requestPermission: () => contacts().requestContactsPermission(),
    read: (region) => contacts().readDeviceContacts(region),
  },
});
