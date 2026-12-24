/**
 * The Contact Picker API (`navigator.contacts.select`): Chrome on Android, in a top-level secure
 * page, in the browser and in the installed app. The person picks who to share from the
 * system's own sheet; nothing else in the address book is visible to the page. iPhone (Safari
 * keeps it behind a flag) and desktop browsers don't have it, and keep typing name and number.
 */
import type { DeviceContact } from '@lendshelf/core/platform/contacts-types';
import { formatPhone, normalisePhone, type CountryCode } from '@lendshelf/core/lib/phone';

/** What the picker returns per person, for the properties asked for. Not in lib.dom. */
export interface PickedContact {
  name?: string[];
  tel?: string[];
}

interface ContactsManager {
  select(
    properties: readonly ('name' | 'tel')[],
    options?: { multiple?: boolean }
  ): Promise<PickedContact[]>;
}

/** True where the system contact picker can be opened. */
export function hasContactPicker(): boolean {
  return typeof window !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window;
}

/** Opens the system picker (needs a tap); resolves to `[]` when the person cancels. */
export async function pickContacts(): Promise<PickedContact[]> {
  const { contacts } = navigator as Navigator & { contacts: ContactsManager };
  return (await contacts.select(['name', 'tel'], { multiple: true })) ?? [];
}

/**
 * A contact from a name and a number as typed or picked: the number in E.164 when it is valid
 * in `region` (else `null`), named by the trimmed name or, without one, the formatted number.
 */
export function toContact(name: string, raw: string, region: CountryCode): DeviceContact | null {
  const phone = normalisePhone(raw, region);
  if (!phone) return null;
  return { name: name.trim() || formatPhone(phone), phone };
}

/**
 * Picked people as contacts, made exactly as the typed form makes them (`toContact`): every
 * valid number under the person's first saved name. Numbers that aren't phone numbers are
 * dropped; each number once.
 */
export function toDeviceContacts(
  picked: readonly PickedContact[],
  region: CountryCode
): DeviceContact[] {
  const byPhone = new Map<string, DeviceContact>();
  for (const person of picked) {
    const name = person.name?.find((n) => n.trim()) ?? '';
    for (const tel of person.tel ?? []) {
      const contact = toContact(name, tel, region);
      if (contact && !byPhone.has(contact.phone)) byPhone.set(contact.phone, contact);
    }
  }
  return [...byPhone.values()];
}
