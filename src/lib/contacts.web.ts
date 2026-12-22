/**
 * Web has no address book. Contacts are a manually managed list (persisted in the contacts
 * store) that the Contacts screen edits; see `webContacts` in the core. Same surface as
 * `contacts.ts`.
 */
import type { CountryCode } from '@lendshelf/core/lib/phone';
import { browserRegion, webContacts } from '@lendshelf/core/platform/web-contacts';

import type { ContactsPermission, DeviceContact } from '@lendshelf/core/platform/contacts-types';

export type { ContactsPermission, DeviceContact } from '@lendshelf/core/platform/contacts-types';

export const HAS_ADDRESS_BOOK = false;

export function deviceRegion(): CountryCode {
  return browserRegion();
}

export function getContactsPermission(): Promise<ContactsPermission> {
  return webContacts.getPermission();
}

export function requestContactsPermission(): Promise<ContactsPermission> {
  return webContacts.requestPermission();
}

export async function presentLimitedAccessPicker(): Promise<boolean> {
  return false;
}

export function readDeviceContacts(_region?: CountryCode): Promise<DeviceContact[]> {
  return webContacts.read();
}
