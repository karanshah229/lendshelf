import { lentOutCopy } from '@lendshelf/core/features/lend/lent-out';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useLoan } from '@lendshelf/core/hooks/use-loans';
import type { Item, WithId } from '@lendshelf/core/types/model';
import { ArrowRight, Clock, PackageCheck } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { useLoanSheets } from '@/features/loans/loan-sheets';
import { ButtonSpinner } from '@/features/loans/whatsapp-button';

/**
 * The copy is out: "Already with Zoya" with Got it back here, so the owner can carry on lending
 * without leaving the page. Once the loan closes, the copy's live data flips and the form shows.
 */
export function AlreadyLent({ item, onClose }: { item: WithId<Item>; onClose(): void }) {
  const { loan } = useLoan(item.activeLoanId);
  const loans = useMemo(() => (loan ? [loan] : []), [loan]);
  const people = useLoanPeople(loans);
  const sheets = useLoanSheets();
  const copy = lentOutCopy({
    title: item.title,
    borrower: loan ? people.name(loan) : null,
    due: item.dueDate,
    status: loan?.status ?? null,
  });
  const open = loan && (loan.status === 'active' || loan.status === 'returnPending') ? loan : null;
  const busy = !!open && sheets.busyId === open.id;

  return (
    <>
      <EmptyState
        icon={Clock}
        title={copy.title}
        description={copy.description}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {open ? (
              <Button disabled={busy} onClick={() => sheets.confirm('gotItBack', open)}>
                {busy ? <ButtonSpinner /> : <PackageCheck aria-hidden />}
                Got it back
              </Button>
            ) : null}
            {item.activeLoanId ? (
              <Button variant="outline" asChild>
                <Link to={`/loan/${item.activeLoanId}`}>
                  <ArrowRight aria-hidden />
                  Open loan
                </Link>
              </Button>
            ) : (
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            )}
          </div>
        }
      />
      {sheets.element}
    </>
  );
}
