import { type Borrower } from '@lendshelf/core/features/lend/borrowers';
import { defaultDueDate, lendDueFields } from '@lendshelf/core/features/lend/due-date';
import { lendDeclinesWarning } from '@lendshelf/core/features/loans/requests';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { shortName } from '@lendshelf/core/features/shared/people';
import { askForPushInContext } from '@lendshelf/core/features/push-ask/ask';
import { requestsOnItems } from '@lendshelf/core/features/shelves/pending-requests';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { api } from '@lendshelf/core/lib/api';
import type { Item, WithId } from '@lendshelf/core/types/model';
import { CircleAlert } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';

import { BookCover } from '@/components/book-cover';
import { Button } from '@/components/ui/button';
import { toastError } from '@/lib/toast';
import { ButtonSpinner } from '@/features/loans/whatsapp-button';

import { BorrowerPicker } from './borrower-picker';
import { DueDatePicker } from './due-date-picker';

/** What the success state shows. `onApp`: the borrower is on LendShelf (picked or matched). */
export type Lent = { borrower: Borrower; due: Date | null; title: string; onApp: boolean };

/** The owner lends a copy to someone on LendShelf, a saved number, or anyone typed in. */
export function LendForm({ item, onLent }: { item: WithId<Item>; onLent(r: Lent): void }) {
  const [borrower, setBorrower] = useState<Borrower | null>(null);
  // `null`: no due date. The default stays 3 weeks.
  const [due, setDue] = useState<Date | null>(() => defaultDueDate());
  const [saving, setSaving] = useState(false);
  // recordLoan declines open requests for this copy: say who, before Lend.
  const { incomingRequests } = useMyLoans();
  const requests = useMemo(
    () => requestsOnItems(incomingRequests, [item.id]),
    [incomingRequests, item.id]
  );
  const people = useLoanPeople(requests);
  const warning = lendDeclinesWarning(requests.map((l) => people.name(l)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!borrower || saving) return;
    setSaving(true);
    try {
      const res = await api.recordLoan({
        itemId: item.id,
        borrowerName: borrower.name.slice(0, 60),
        ...(borrower.phone ? { borrowerPhone: borrower.phone } : {}),
        ...lendDueFields(due),
      });
      // A typed number can belong to someone on LendShelf too.
      onLent({ borrower, due, title: item.title, onApp: !!borrower.uid || res.onApp === true });
      void askForPushInContext('lend', { name: borrower.name, title: item.title });
    } catch (err) {
      toastError(err, 'Couldn’t record the loan. Please try again.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-8">
      <div className="flex items-center gap-3">
        <BookCover uri={item.coverUrl} title={item.title} size="sm" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="line-clamp-2 text-base font-semibold leading-5">{item.title}</h2>
          {item.authors.length ? (
            <p className="truncate text-sm text-muted-foreground">{item.authors.join(', ')}</p>
          ) : null}
        </div>
      </div>

      {warning ? (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
        >
          <CircleAlert
            className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden
          />
          <p>{warning}</p>
        </div>
      ) : null}

      <section aria-labelledby="lend-who" className="flex flex-col gap-2.5">
        <h2 id="lend-who" className="text-sm font-semibold">
          Who’s borrowing it?
        </h2>
        <BorrowerPicker value={borrower} onChange={setBorrower} />
      </section>

      <section aria-labelledby="lend-when" className="flex flex-col gap-2.5">
        <h2 id="lend-when" className="text-sm font-semibold">
          When should it come back?
        </h2>
        <DueDatePicker value={due} onChange={setDue} disabled={saving} />
      </section>

      <Button type="submit" size="lg" disabled={!borrower || saving} className="sm:self-start">
        {saving ? <ButtonSpinner /> : null}
        {saving
          ? 'Lending…'
          : borrower
            ? `Lend to ${shortName(borrower.name)}`
            : 'Choose who’s borrowing it'}
      </Button>
    </form>
  );
}
