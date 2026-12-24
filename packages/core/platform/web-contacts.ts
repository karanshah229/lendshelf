/**
 * Contacts in a browser: there is no address book to read, so they are a list the user types in
 * or, in the web app on Android, picks with the system contact picker (kept in the contacts
 * store). Used by the web app and by the Expo app's web build.
 */
import { DEFAULT_REGION, toCountryCode, type CountryCode } from '../lib/phone';
import { useContactsStore } from '../stores/contacts';

import type { ContactsAdapter } from './index';

export function browserRegion(): CountryCode {
  if (typeof navigator === 'undefined') return DEFAULT_REGION;
  const match = /-([A-Za-z]{2})$/.exec(navigator.language ?? '');
  return toCountryCode(match?.[1]);
}

export const webContacts: ContactsAdapter = {
  hasAddressBook: false,
  deviceRegion: browserRegion,
  // The typed-in list needs no permission.
  getPermission: async () => 'granted',
  requestPermission: async () => 'granted',
  read: async () =>
    [...useContactsStore.getState().manualContacts].sort((a, b) => a.name.localeCompare(b.name)),
};
