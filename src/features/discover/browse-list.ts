/**
 * The Browse lists, pure (Dec 2026 page structure): Available now, New this week and Popular in
 * your circle. The Browse tab shows a capped preview of each; "See all" opens /browse/<list>,
 * a full page with search and filter chips. Navigation is in open-browse-list.ts.
 */
import { filterByQuery } from '@/lib/search';

import { shortNames } from '@/features/shared/people';

export type BrowseList = 'available' | 'new' | 'popular';

export const BROWSE_LISTS: readonly BrowseList[] = ['available', 'new', 'popular'];

/** Section and page titles (the same words on both). */
export const BROWSE_LIST_TITLES: Record<BrowseList, string> = {
  available: 'Available now',
  new: 'New this week',
  popular: 'Popular in your circle',
};

/** Books in a cover section on the Browse tab (and in a row on Home). */
export const BROWSE_PREVIEW_MAX = 6;
/** Rows in the Popular section on the Browse tab. */
export const BROWSE_POPULAR_PREVIEW_MAX = 5;
/** A list page shows this many at a time, then "Show more". */
export const BROWSE_PAGE_SIZE = 60;

/** The route param, checked: anything else is not a list. */
export function parseBrowseList(value: unknown): BrowseList | null {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && (BROWSE_LISTS as readonly string[]).includes(v)
    ? (v as BrowseList)
    : null;
}

const books = (n: number) => `${n} ${n === 1 ? 'book' : 'books'}`;

/** The line under a list page's title: "12 books you can ask for now". */
export function browseCountLine(list: BrowseList, n: number): string {
  switch (list) {
    case 'available':
      return `${books(n)} you can ask for now`;
    case 'new':
      return `${books(n)} added in the last 7 days`;
    case 'popular':
      return `${books(n)} several friends own that you don’t`;
  }
}

/** Chip key for "every owner". */
export const ALL = 'all';

export interface OwnerOption {
  key: string;
  label: string;
  count: number;
}

/**
 * Owner chips for a list page: "All", then one chip per friend with how many of their books are
 * on the list, most first (ties by name). None when the list has fewer than two owners, since a
 * chip per person would then filter nothing.
 */
export function ownerOptions(
  items: readonly { ownerId: string }[],
  nameOf: (uid: string) => string
): OwnerOption[] {
  const counts = new Map<string, number>();
  for (const i of items) counts.set(i.ownerId, (counts.get(i.ownerId) ?? 0) + 1);
  if (counts.size < 2) return [];
  const owners = [...counts.entries()]
    .map(([ownerId, count]) => ({ ownerId, count, name: nameOf(ownerId) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const labels = shortNames(owners.map((o) => o.name));
  return [
    { key: ALL, label: 'All', count: items.length },
    ...owners.map((o, i) => ({ key: o.ownerId, label: labels[i] || o.name, count: o.count })),
  ];
}

/**
 * A cover list (Available now, New this week) narrowed by the chosen owner chip and the search
 * box (title, author or the owner's name), best match first. An owner no longer on the list
 * counts as "All".
 */
export function filterBrowseItems<T extends { ownerId: string; title: string; authors: string[] }>(
  items: readonly T[],
  { query, owner, nameOf }: { query: string; owner: string; nameOf: (uid: string) => string }
): T[] {
  const byOwner =
    owner === ALL || !items.some((i) => i.ownerId === owner)
      ? items
      : items.filter((i) => i.ownerId === owner);
  return filterByQuery(byOwner, query, (i) => ({
    title: i.title,
    authors: i.authors,
    people: [nameOf(i.ownerId)],
  }));
}

/** Popular's chips: every book, or only those a friend can lend now. */
export type PopularFilter = typeof ALL | 'available';

export const popularOptions = (
  entries: readonly { availableCount: number }[]
): { key: PopularFilter; label: string; count: number }[] => [
  { key: ALL, label: 'All', count: entries.length },
  {
    key: 'available',
    label: 'Available now',
    count: entries.filter((e) => e.availableCount > 0).length,
  },
];

/** Popular narrowed by its chip and the search box (title, author or a friend who owns it). */
export function filterPopular<
  T extends {
    title: string;
    authors: string[];
    availableCount: number;
    copies: readonly { ownerId: string }[];
  },
>(
  entries: readonly T[],
  {
    query,
    filter,
    nameOf,
  }: { query: string; filter: PopularFilter; nameOf: (uid: string) => string }
): T[] {
  const chosen = filter === 'available' ? entries.filter((e) => e.availableCount > 0) : entries;
  return filterByQuery(chosen, query, (e) => ({
    title: e.title,
    authors: e.authors,
    people: [...new Set(e.copies.map((c) => c.ownerId))].map(nameOf),
  }));
}
