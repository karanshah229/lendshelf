/**
 * What the Lend screen says for a copy that is out (UX E7 failure exits, G13): "Already with
 * Zoya" and why, so the owner can tap Got it back and carry on lending. Pure for tests.
 */
import { shortName } from '@/features/shared/people';
import { backLabel, type DateInput } from '@/lib/dates';
import type { LoanStatus } from '@/types/model';

export interface LentOutInput {
  title: string;
  /** The borrower's display name, or null while the loan is still loading. */
  borrower: string | null;
  /** The copy's due date. */
  due: DateInput | null | undefined;
  /** The open loan's status, or null while it is still loading. */
  status: LoanStatus | null;
}

export function lentOutCopy(
  { title, borrower, due, status }: LentOutInput,
  now: Date = new Date()
): { title: string; description: string } {
  const name = borrower?.trim() ? borrower.trim() : null;
  const book = `“${title}”`;
  const then = 'If you have it, mark it returned, then lend it again.';
  if (name && status === 'returnPending') {
    return {
      title: `Already with ${name}`,
      description: `${shortName(name)} says ${book} is back. ${then}`,
    };
  }
  const out = `${book} is out right now${due ? ` (${backLabel(due, now)})` : ''}.`;
  return {
    title: name ? `Already with ${name}` : 'Already lent out',
    description: `${out} ${then}`,
  };
}
