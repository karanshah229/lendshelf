/**
 * Filling the type-it-in form from a photo of the book (`api.readCover`).
 * Only empty fields are filled, so nothing the user typed is overwritten.
 */
import type { CoverText, ReadCoverRequest } from '@/lib/api';
import { formatIsbn } from '@/features/add/isbn';

export type CoverField = 'title' | 'author' | 'ISBN';

export interface ManualFields {
  title: string;
  authors: string;
  isbn: string;
}

/** What reading a photo did, for the line under the photo. */
export type CoverReadState =
  | { status: 'idle' }
  | { status: 'reading' }
  | { status: 'filled'; fields: CoverField[] }
  /** Read fine, but every field it found was already filled in. */
  | { status: 'nothingNew' }
  | { status: 'unreadable' }
  | { status: 'failed'; limit?: boolean };

/** The base64 the backend wants, from an image picker asset (web gives a data: URL). */
export function photoBase64(asset: { base64?: string | null; uri: string }): string | null {
  const raw = asset.base64 ?? (asset.uri.startsWith('data:') ? asset.uri : null);
  if (!raw) return null;
  const comma = raw.startsWith('data:') ? raw.indexOf(',') : -1;
  return comma >= 0 ? raw.slice(comma + 1) : raw;
}

/** The mime types `readCover` accepts; null for anything else (HEIC and so on). */
export function readableMimeType(mimeType: string | null): ReadCoverRequest['mimeType'] | null {
  return mimeType === 'image/jpeg' || mimeType === 'image/png' || mimeType === 'image/webp'
    ? mimeType
    : null;
}

/** The form with the empty fields filled from the photo, and which fields that was. */
export function fillFromCover(
  current: ManualFields,
  read: CoverText
): { fields: ManualFields; filled: CoverField[] } {
  const fields = { ...current };
  const filled: CoverField[] = [];
  if (!current.title.trim() && read.title) {
    fields.title = read.title;
    filled.push('title');
  }
  if (!current.authors.trim() && read.authors.length) {
    fields.authors = read.authors.join(', ');
    filled.push('author');
  }
  if (!current.isbn.trim() && read.isbn) {
    fields.isbn = formatIsbn(read.isbn);
    filled.push('ISBN');
  }
  return { fields, filled };
}

/** "title, author and ISBN" */
export function listFields(fields: CoverField[]): string {
  if (fields.length <= 1) return fields.join('');
  return `${fields.slice(0, -1).join(', ')} and ${fields[fields.length - 1]}`;
}
