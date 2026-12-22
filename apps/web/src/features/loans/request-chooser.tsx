import { expiryLabel } from '@lendshelf/core/features/loans/buckets';
import type { LoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { shortName } from '@lendshelf/core/features/shared/people';
import { timeAgo } from '@lendshelf/core/lib/dates';
import type { Loan, WithId } from '@lendshelf/core/types/model';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { loanPath } from './needs-you-card';

type L = WithId<Loan>;

/** "2 people want Animal Farm" → pick who gets it, decline one, or decline all. */
export function RequestChooser({
  loans,
  people,
  onClose,
  onLend,
  onDecline,
  onDeclineAll,
}: {
  loans: L[] | null;
  people: LoanPeople;
  onClose(): void;
  onLend(l: L): void;
  onDecline(l: L): void;
  onDeclineAll(loans: L[]): void;
}) {
  const title = loans?.[0]?.title ?? '';
  return (
    <Dialog open={!!loans} onOpenChange={(o) => !o && onClose()}>
      {loans ? (
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Who gets “{title}”?</DialogTitle>
            <DialogDescription>
              The others are told it went to someone else, and we’ll tell them when it’s back.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-3">
            {loans.map((l) => {
              const name = people.name(l);
              const oneWay = people.notInContacts(l);
              return (
                <li key={l.id} className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="flex flex-col gap-0.5">
                    <Link
                      to={loanPath(l.id)}
                      onClick={onClose}
                      className="self-start rounded-sm font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {name}
                    </Link>
                    {oneWay ? (
                      <span className="text-xs text-muted-foreground">{oneWay}</span>
                    ) : null}
                    {l.message ? (
                      <p className="line-clamp-2 text-sm">“{l.message.trim()}”</p>
                    ) : null}
                    <span className="text-xs text-muted-foreground">
                      {[l.requestedAt ? `Asked ${timeAgo(l.requestedAt)}` : null, expiryLabel(l)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={() => onLend(l)}>
                      Lend to {shortName(name)}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => onDecline(l)}
                      aria-label={`Decline ${shortName(name)}’s request`}
                    >
                      Decline
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {loans.length > 1 ? (
            <Button variant="ghost" className="self-center" onClick={() => onDeclineAll(loans)}>
              Decline all
            </Button>
          ) : null}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
