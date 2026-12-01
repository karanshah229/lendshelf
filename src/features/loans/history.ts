/**
 * Pure helpers for loan history: the Loans tab's History preview and the Loan history page
 * (`/loan-history`), which has search, the All / Lent / Borrowed / Requests chips and month groups.
 */
import type { Loan, WithId } from '@/types/model';

import { closedMs, historyKind, type HistoryFilter } from '@/features/loans/buckets';
import { filterByQuery } from '@/lib/search';

type L = WithId<Loan>;

/** Rows in the Loans tab's History section; the rest are on the Loan history page. */
export const HISTORY_PREVIEW = 5;
/** Rows the Loan history page adds per "Show more". */
export const HISTORY_PAGE = 20;

export const HISTORY_FILTERS: readonly { key: HistoryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'lent', label: 'Lent' },
  { key: 'borrowed', label: 'Borrowed' },
  { key: 'requests', label: 'Requests' },
];

/** How many closed loans each history chip would show. */
export function historyCounts(history: readonly L[], uid: string): Record<HistoryFilter, number> {
  const counts: Record<HistoryFilter, number> = {
    all: history.length,
    lent: 0,
    borrowed: 0,
    requests: 0,
  };
  for (const l of history) counts[historyKind(l, uid)] += 1;
  return counts;
}

/**
 * History rows matching the chip and the search box (title or the other person's name). Keeps
 * the history's order (newest first) so the month groups stay in date order.
 */
export function searchHistory(
  history: readonly L[],
  opts: { uid: string; filter: HistoryFilter; query: string; name(l: L): string }
): L[] {
  const inFilter =
    opts.filter === 'all'
      ? [...history]
      : history.filter((l) => historyKind(l, opts.uid) === opts.filter);
  const matched = new Set(
    filterByQuery(inFilter, opts.query, (l) => ({ title: l.title, people: [opts.name(l)] }))
  );
  return inFilter.filter((l) => matched.has(l));
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** "This month", or "November 2026". */
export function historyMonthTitle(date: Date, now: Date = new Date()): string {
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()) {
    return 'This month';
  }
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export interface HistoryMonth {
  /** "2026-11", or "undated". */
  key: string;
  title: string;
  data: L[];
}

/**
 * Groups closed loans (already newest first) by the month they closed, in that order. Loans with
 * no date at all go last under "Earlier".
 */
export function groupHistoryByMonth(loans: readonly L[], now: Date = new Date()): HistoryMonth[] {
  const groups = new Map<string, HistoryMonth>();
  const undated: L[] = [];
  for (const l of loans) {
    const ms = closedMs(l);
    if (!ms) {
      undated.push(l);
      continue;
    }
    const d = new Date(ms);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const g = groups.get(key);
    if (g) g.data.push(l);
    else groups.set(key, { key, title: historyMonthTitle(d, now), data: [l] });
  }
  const months = [...groups.values()];
  if (undated.length) months.push({ key: 'undated', title: 'Earlier', data: undated });
  return months;
}
