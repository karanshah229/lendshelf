import type { Borrower } from '@lendshelf/core/features/lend/borrowers';
import { normalisePhoneLenient, type CountryCode } from '@lendshelf/core/lib/phone';

export interface ManualErrors {
  name?: string;
  phone?: string;
}

/** A search that is mostly digits is more likely a number than a name. */
export function splitSearch(query: string): { name: string; phone: string } {
  const q = query.trim();
  return /^[+\d\s()-]{5,}$/.test(q) ? { name: '', phone: q } : { name: q, phone: '' };
}

/** "Someone else": a name (60 at most) and, if given, a number that makes sense. */
export function checkManualBorrower(
  name: string,
  phone: string,
  region: CountryCode
): { borrower: Borrower; errors?: undefined } | { borrower?: undefined; errors: ManualErrors } {
  const cleanName = name.replace(/\s+/g, ' ').trim();
  const e164 = phone.trim() ? normalisePhoneLenient(phone, region) : null;
  const errors: ManualErrors = {};
  if (!cleanName) errors.name = 'Enter their name.';
  else if (cleanName.length > 60) errors.name = 'That name is too long.';
  if (phone.trim() && !e164)
    errors.phone = 'That number doesn’t look right. Include the country code if it’s not local.';
  if (errors.name || errors.phone) return { errors };
  return { borrower: { name: cleanName, phone: e164, uid: null } };
}
