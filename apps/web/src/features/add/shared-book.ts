import { isValidIsbn10, isbn10to13, normaliseIsbn } from '@lendshelf/core/features/add/isbn';

/**
 * What another app shared to LendShelf (the manifest's share target opens
 * `/add?title=…&text=…&url=…`), worked out without regexes:
 *   isbn      an ISBN-10/13 with a valid check digit, in the text or a known link shape
 *   olWork    an Open Library work link, opened with `resolveBook({ olWorkKey })`
 *   gbVolume  a Google Books link, opened with `resolveBook({ gbVolumeId })`
 *   search    anything else with words in it: the Search tab's query
 *   none      nothing usable (a bare link to some other site)
 */
export type SharedBook =
  | { kind: 'isbn'; isbn: string }
  | { kind: 'olWork'; workKey: string }
  | { kind: 'gbVolume'; volumeId: string }
  | { kind: 'search'; query: string }
  | { kind: 'none' };

/** The share target's query parameters (see `share_target` in vite.config.ts). */
export const SHARE_PARAMS = ['title', 'text', 'url'] as const;

export interface SharedInput {
  title?: string | null;
  text?: string | null;
  url?: string | null;
}

/** The shared fields when any of them is in the query string, otherwise null. */
export function readShareParams(params: URLSearchParams): SharedInput | null {
  if (!SHARE_PARAMS.some((p) => params.has(p))) return null;
  return { title: params.get('title'), text: params.get('text'), url: params.get('url') };
}

/** The same query string without the share parameters (so Back or refresh doesn't re-run it). */
export function withoutShareParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  SHARE_PARAMS.forEach((p) => next.delete(p));
  return next;
}

// ---------- ISBNs in free text ----------

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isLetter = (c: string | undefined): boolean =>
  c !== undefined && c.toLowerCase() !== c.toUpperCase();
const isX = (c: string | undefined): boolean => c === 'X' || c === 'x';
/** Hyphens (ASCII and Unicode) and spaces may group an ISBN's digits. */
const SEPARATORS = new Set(['-', ' ', '\u00a0', '\u2010', '\u2011', '\u2012', '\u2013']);
/** An ISBN ends where neither a digit nor a letter follows. */
const endsAt = (text: string, i: number): boolean => !isDigit(text[i]) && !isLetter(text[i]);

/** A single separator between two of an ISBN's digits (or before an ISBN-10's final X). */
function groupsDigits(text: string, i: number, count: number): boolean {
  const c = text[i];
  if (c === undefined || !SEPARATORS.has(c)) return false;
  return isDigit(text[i + 1]) || (count === 9 && isX(text[i + 1]));
}

/**
 * The ISBN (as ISBN-13) whose first digit is at `start`, if one is there. Digits may be grouped
 * by single hyphens or spaces; an ISBN-10 may end in X. A 13-digit match wins over a 10-digit one.
 */
function isbnAt(text: string, start: number, allowIsbn10: boolean): string | null {
  let digits = '';
  let isbn10: string | null = null;
  let i = start;
  while (i < text.length && digits.length < 13) {
    const c = text[i];
    if (isDigit(c)) {
      digits += c;
      i += 1;
      if (digits.length === 10 && endsAt(text, i)) isbn10 = digits;
      if (digits.length === 13 && endsAt(text, i)) {
        const isbn = normaliseIsbn(digits);
        if (isbn) return isbn;
      }
    } else if (isX(c) && digits.length === 9) {
      if (endsAt(text, i + 1)) isbn10 = `${digits}X`;
      break;
    } else if (groupsDigits(text, i, digits.length)) {
      i += 1;
    } else {
      break;
    }
  }
  return allowIsbn10 && isbn10 ? normaliseIsbn(isbn10) : null;
}

/**
 * The first valid ISBN in `text`, as ISBN-13. ISBN-10s count only when `allowIsbn10` (one random
 * 10-digit number in 11 passes the ISBN-10 check, so links don't use it).
 */
export function findIsbn(text: string, allowIsbn10 = true): string | null {
  for (let i = 0; i < text.length; i++) {
    if (!isDigit(text[i]) || isDigit(text[i - 1])) continue;
    const isbn = isbnAt(text, i, allowIsbn10);
    if (isbn) return isbn;
  }
  return null;
}

// ---------- Links ----------

type LinkResult =
  | { kind: 'isbn'; isbn: string }
  | { kind: 'olWork'; workKey: string }
  | { kind: 'gbVolume'; volumeId: string }
  | { kind: 'olEdition'; editionKey: string };

/** "OL45804W"-style keys: "OL", digits, then the type letter. */
function isOlKey(s: string | undefined, type: 'W' | 'M'): s is string {
  if (!s || s.length < 4 || !s.startsWith('OL') || !s.endsWith(type)) return false;
  return [...s.slice(2, -1)].every((c) => isDigit(c));
}

/** Google Books volume ids are letters, digits, "-" and "_". */
function isVolumeId(s: string | null | undefined): s is string {
  if (!s || s.length < 6 || s.length > 32) return false;
  return [...s].every((c) => isDigit(c) || isLetter(c) || c === '-' || c === '_');
}

function asIsbn10(s: string | undefined): string | null {
  const id = (s ?? '').toUpperCase();
  return isValidIsbn10(id) ? isbn10to13(id) : null;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // A malformed escape: use it as it is.
  }
}

/** /isbn/<isbn>, /works/OL…W, /books/OL…M */
function readOpenLibrary(path: string[]): LinkResult | null {
  const [type, id] = path;
  const isbn = type === 'isbn' ? normaliseIsbn(safeDecode(id ?? '')) : null;
  if (isbn) return { kind: 'isbn', isbn };
  if (type === 'works' && isOlKey(id, 'W')) return { kind: 'olWork', workKey: id };
  if (type === 'books' && isOlKey(id, 'M')) return { kind: 'olEdition', editionKey: id };
  return null;
}

/** books.google.<tld>/books?id=…, (books.)google.<tld>/books/edition/<title or _>/<id> */
function readGoogleBooks(url: URL, path: string[]): LinkResult | null {
  if (path[0] !== 'books') return null;
  const id = url.searchParams.get('id');
  if (isVolumeId(id)) return { kind: 'gbVolume', volumeId: id };
  const last = path[3];
  return path[1] === 'edition' && isVolumeId(last) ? { kind: 'gbVolume', volumeId: last } : null;
}

/** /dp/<ASIN>, /<slug>/dp/<ASIN>, /gp/product/<ASIN>: a print book's ASIN is its ISBN-10. */
function readAmazon(path: string[]): LinkResult | null {
  const dp = path.indexOf('dp');
  const product = path.findIndex((p, i) => p === 'product' && path[i - 1] === 'gp');
  const at = dp >= 0 ? dp : product;
  const isbn = at >= 0 ? asIsbn10(path[at + 1]) : null;
  return isbn ? { kind: 'isbn', isbn } : null;
}

function readLink(url: URL): LinkResult | null {
  const labels = url.hostname
    .toLowerCase()
    .split('.')
    .filter((l) => l !== 'www' && l !== 'm');
  const path = url.pathname.split('/').filter(Boolean);

  let site: LinkResult | null = null;
  if (labels.join('.') === 'openlibrary.org') site = readOpenLibrary(path);
  else if (labels[0] === 'google' || (labels[0] === 'books' && labels[1] === 'google'))
    site = readGoogleBooks(url, path);
  else if (labels.includes('amazon')) site = readAmazon(path);
  if (site) return site;

  const param = normaliseIsbn(url.searchParams.get('isbn'));
  if (param) return { kind: 'isbn', isbn: param };
  const isbn = findIsbn(safeDecode(url.href), false);
  return isbn ? { kind: 'isbn', isbn } : null;
}

/** Punctuation that often trails a link pasted into a sentence. */
const TRAILING = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '>', '"', "'"]);

function parseLink(token: string): URL | null {
  let end = token.length;
  while (end > 0 && TRAILING.has(token[end - 1] as string)) end -= 1;
  const candidate = token.slice(0, end);
  if (!candidate.startsWith('http://') && !candidate.startsWith('https://')) return null;
  try {
    return new URL(candidate);
  } catch {
    return null;
  }
}

/** Whitespace-separated tokens (no regex: Sonar rule). */
function tokens(text: string): string[] {
  const out: string[] = [];
  let current = '';
  for (const c of text) {
    if (c.trim() === '') {
      if (current) out.push(current);
      current = '';
    } else {
      current += c;
    }
  }
  if (current) out.push(current);
  return out;
}

/** Splits shared text into its links and the words around them. */
function splitText(text: string): { links: URL[]; words: string } {
  const links: URL[] = [];
  const words: string[] = [];
  for (const token of tokens(text)) {
    const link = parseLink(token);
    if (link) links.push(link);
    else words.push(token);
  }
  return { links, words: words.join(' ') };
}

/** Page titles end with the site's name; it only gets in the way of a search. */
const SITE_SUFFIXES = [
  ' | Open Library',
  ' - Google Books',
  ': Amazon.com: Books',
  ' : Amazon.in: Books',
];

function cleanQuery(raw: string): string {
  let s = tokens(raw).join(' ');
  for (const suffix of SITE_SUFFIXES) {
    if (s.toLowerCase().endsWith(suffix.toLowerCase())) s = s.slice(0, -suffix.length).trim();
  }
  return s.length > 120 ? s.slice(0, 120).trim() : s;
}

/**
 * What was shared, in order of certainty: an ISBN in a link, an ISBN in the title or text, an
 * Open Library or Google Books record, then the title (or the text without its links) to search.
 */
export function parseSharedBook(input: SharedInput): SharedBook {
  const title = input.title?.trim() ?? '';
  const text = splitText(input.text ?? '');
  const links = [input.url ?? '', ...text.links.map((l) => l.href)]
    .map((l) => parseLink(l.trim()))
    .filter((l): l is URL => l !== null);

  const results = links.map(readLink).filter((r): r is LinkResult => r !== null);
  const fromLink = results.find((r) => r.kind === 'isbn');
  if (fromLink) return fromLink;

  const isbn = findIsbn(`${title}\n${text.words}`);
  if (isbn) return { kind: 'isbn', isbn };

  const record = results.find((r) => r.kind === 'olWork' || r.kind === 'gbVolume');
  if (record) return record;

  const query = cleanQuery(title || text.words);
  if (query) return { kind: 'search', query };
  // An Open Library edition has no lookup of its own; its key finds it in a search.
  const edition = results.find((r) => r.kind === 'olEdition');
  if (edition) return { kind: 'search', query: edition.editionKey };
  return { kind: 'none' };
}
