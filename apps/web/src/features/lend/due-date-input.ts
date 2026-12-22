/**
 * The web's "Pick a date" box is a native `<input type="date">` (`YYYY-MM-DD`). These turn its
 * value into a due date and check it against the backend's range: today … +1 year.
 */
import { maxDueDate, minDueDate } from '@lendshelf/core/features/lend/due-date';
import { formatLongDate, toISODate } from '@lendshelf/core/lib/dates';

export const DUE_TOO_EARLY = 'Pick today or a later day.';

export function dueTooLate(now: Date = new Date()): string {
  return `Pick a day up to ${formatLongDate(maxDueDate(now))}.`;
}

/** `YYYY-MM-DD` for the input's value, min and max. */
export const dateInputValue = (d: Date): string => toISODate(d);

/** The input's value as a local date, or an error to show under it. */
export function parseDueInput(
  raw: string,
  now: Date = new Date()
): { date: Date; error?: undefined } | { date?: undefined; error: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return { error: 'Pick a date.' };
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const date = new Date(y, mo, d);
  // 2026-02-31 rolls over to March: not a real day.
  if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) {
    return { error: 'Pick a date.' };
  }
  if (date < minDueDate(now)) return { error: DUE_TOO_EARLY };
  if (date > maxDueDate(now)) return { error: dueTooLate(now) };
  return { date };
}
