import { shortName } from '@lendshelf/core/features/shared/people';
import type { Loan } from '@lendshelf/core/types/model';

/** The loan actions that ask "are you sure?" first ('decline' opens the reasons dialog). */
export type ConfirmKind =
  'gotItBack' | 'notBackYet' | 'notCollected' | 'markReturned' | 'cancelRequest' | 'decline';

export interface ConfirmCopy {
  title: string;
  description: string | null;
  confirm: string;
  cancel: string;
  destructive?: boolean;
}

/** Words for each confirm dialog, the same as the phone app's confirm sheets (E4, E6). */
export function confirmCopy(
  kind: ConfirmKind,
  loan: Pick<Loan, 'title' | 'status'> & Partial<Pick<Loan, 'borrowerUid'>>,
  other: string
): ConfirmCopy {
  const name = shortName(other);
  const title = `“${loan.title}”`;
  switch (kind) {
    case 'gotItBack':
      return {
        title: `Got ${title} back from ${name}?`,
        description:
          // A borrower who isn't on LendShelf can't say they returned it.
          loan.status === 'returnPending' || loan.borrowerUid === null
            ? 'It goes back on your shelf and the loan closes.'
            : `${name} hasn’t said they returned it. It goes back on your shelf and the loan closes.`,
        confirm: 'Yes, it’s back',
        cancel: 'Cancel',
      };
    case 'notBackYet':
      return {
        title: `Tell ${name} you haven’t got ${title} back?`,
        description: 'The loan stays open and due-date reminders start again.',
        confirm: 'Not back yet',
        cancel: 'Cancel',
      };
    case 'notCollected':
      return {
        title: 'Close this loan as not collected?',
        description: `Use this if ${name} never picked up ${title}. It’s available again, and ${name} isn’t asked for a review.`,
        confirm: 'Close loan',
        cancel: 'Cancel',
      };
    case 'markReturned':
      return {
        title: `Did you give ${title} back to ${name}?`,
        description: `${name} will be asked to confirm they have it.`,
        confirm: 'Yes, I’ve returned it',
        cancel: 'Not yet',
      };
    case 'cancelRequest':
      return {
        title: 'Cancel your request?',
        description: `${name} won’t see your request for ${title} any more.`,
        confirm: 'Cancel request',
        cancel: 'Keep it',
        destructive: true,
      };
    case 'decline':
      return {
        title: 'Decline this request?',
        description: `${name} will be told you can’t lend ${title} right now.`,
        confirm: 'Decline',
        cancel: 'Cancel',
        destructive: true,
      };
  }
}
