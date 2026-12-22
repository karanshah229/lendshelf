/**
 * The type-it-in form's rules: validation and the candidate it creates. Kept apart from the
 * component so they are tested without Firebase.
 */
import { normaliseIsbn } from '@lendshelf/core/features/add/isbn';
import { parseAuthors } from '@lendshelf/core/features/add/save';
import type { AddCandidate } from '@lendshelf/core/features/add/types';

export const MAX_TITLE = 300;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export interface ManualPhoto {
  /** A `data:` URL: shown as the preview, uploaded on save. */
  uri: string;
  mimeType: string | null;
}

export interface ManualErrors {
  title?: string;
  isbn?: string;
}

/** Field errors, in the phone app's words; empty when the form can continue. */
export function validateManual(fields: { title: string; isbn: string }): ManualErrors {
  const title = fields.title.replace(/\s+/g, ' ').trim();
  const errors: ManualErrors = {};
  if (!title) errors.title = 'Enter the book’s title.';
  else if (title.length > MAX_TITLE) errors.title = 'That title is too long.';
  if (fields.isbn.trim() && !normaliseIsbn(fields.isbn)) {
    errors.isbn = 'That isn’t a valid ISBN. Leave it empty if unsure.';
  }
  return errors;
}

/** A new hand-entered book (its Book is created when the copy is saved). */
export function manualCandidate(input: {
  title: string;
  authors: string;
  isbn: string;
  photo: ManualPhoto | null;
  language: string | null;
  now?: number;
}): AddCandidate {
  return {
    key: `manual-${input.now ?? Date.now()}`,
    workId: null,
    title: input.title.replace(/\s+/g, ' ').trim(),
    authors: parseAuthors(input.authors),
    coverUrl: input.photo?.uri ?? null,
    isCustom: true,
    isbn: input.isbn.trim() ? normaliseIsbn(input.isbn) : null,
    language: input.language,
    newWork: {
      localCoverUri: input.photo?.uri ?? null,
      coverMimeType: input.photo?.mimeType ?? null,
    },
  };
}

/** Reads a picked file as a `data:` URL. */
export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Couldn’t read that file.'));
    reader.readAsDataURL(file);
  });
}
