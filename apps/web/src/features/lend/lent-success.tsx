import { lentMessage } from '@lendshelf/core/features/lend/borrowers';
import { relativeDueLabel } from '@lendshelf/core/features/lend/due-date';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { openWhatsApp } from '@lendshelf/core/features/loans/messages';
import { shortName } from '@lendshelf/core/features/shared/people';
import { useProfile } from '@lendshelf/core/hooks/use-auth';
import { formatShortDate } from '@lendshelf/core/lib/dates';
import { Check, UserPlus } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { WhatsAppButton } from '@/features/loans/whatsapp-button';

import type { Lent } from './lend-form';

/** After lending: what happened, Tell them on WhatsApp, and Invite them if they're not on the app. */
export function LentSuccess({ borrower, due, title, onApp, onDone }: Lent & { onDone(): void }) {
  const invite = useInvite();
  const firstName = shortName(borrower.name) || borrower.name;
  // Greet by their profile name; someone not on the app gets "Hi!".
  const { profile } = useProfile(borrower.uid);
  const heading = useRef<HTMLHeadingElement>(null);
  // The form is gone: move focus to what happened, so it is read out.
  useEffect(() => heading.current?.focus(), []);

  const tell = () => {
    if (!borrower.phone) return;
    void openWhatsApp(
      borrower.phone,
      lentMessage({
        borrowerName: borrower.uid ? (profile?.name ?? null) : null,
        title,
        dueDate: due,
      })
    );
  };

  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500/15">
        <Check className="size-8 text-emerald-600 dark:text-emerald-400" aria-hidden />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-bold tracking-tight outline-none">
          Lent to {borrower.name}
        </h2>
        <p className="text-sm text-muted-foreground">
          {due
            ? `“${title}” is due back ${formatShortDate(due)} (${relativeDueLabel(due)}).`
            : `No due date: ${firstName} can keep “${title}” as long as they like.`}
          {onApp ? ' They’ll see it in their Loans tab.' : ''}
        </p>
      </div>
      {onApp ? null : (
        // Lending to someone not on the app is a natural moment to invite them.
        <div className="flex w-full flex-col items-center gap-2 rounded-xl border px-4 py-4">
          <p className="text-sm">{firstName} isn’t on LendShelf. Invite them?</p>
          <Button
            variant="outline"
            onClick={() => void invite(borrower.phone)}
            aria-label={`Invite ${firstName} to LendShelf`}
          >
            <UserPlus aria-hidden />
            Invite {firstName}
          </Button>
        </div>
      )}
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-72">
        {borrower.phone ? (
          <WhatsAppButton size="lg" label="Tell them on WhatsApp" onClick={tell} />
        ) : null}
        <Button size="lg" variant={borrower.phone ? 'outline' : 'default'} onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
