/**
 * CONTRACT (built by the loans area; used by Home and Loans): the "Needs you" cards, in the
 * core's order (`useNeedsYou`), each with its actions, as the Expo app's
 * src/features/loans/needs-you-card.tsx does. `limit` caps how many show (Home shows a few
 * with "See all" to Loans).
 *
 * Renders only the cards (no heading): put it in a `<Section title="Needs you"
 * count={cards.length}>` from `useNeedsYou()`. With no cards it shows nothing, but stays
 * mounted so a dialog opened from the last card (e.g. "Lent to Asha") outlives it.
 */
import { cardLoans } from '@lendshelf/core/features/loans/needs-you';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import type { Loan, WithId } from '@lendshelf/core/types/model';
import { useMemo, useState } from 'react';

import { useLoanSheets } from './loan-sheets';
import { NeedsYouCard } from './needs-you-card';
import { RequestChooser } from './request-chooser';

type L = WithId<Loan>;

export function NeedsYouList({ limit }: { limit?: number }) {
  const { cards: all } = useNeedsYou();
  const cards = useMemo(() => (limit === undefined ? all : all.slice(0, limit)), [all, limit]);
  const loans = useMemo(() => cards.flatMap(cardLoans), [cards]);
  const people = useLoanPeople(loans);
  const sheets = useLoanSheets();
  const [chooser, setChooser] = useState<L[] | null>(null);
  return (
    <>
      {cards.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {cards.map((card) => (
            <NeedsYouCard
              key={card.key}
              card={card}
              people={people}
              sheets={sheets}
              onChoose={setChooser}
            />
          ))}
        </div>
      ) : null}
      {sheets.element}
      <RequestChooser
        loans={chooser}
        people={people}
        onClose={() => setChooser(null)}
        onLend={(l) => {
          setChooser(null);
          sheets.accept(l);
        }}
        onDecline={(l) => {
          setChooser(null);
          sheets.confirm('decline', l);
        }}
        onDeclineAll={(ls) => {
          setChooser(null);
          sheets.declineAll(ls);
        }}
      />
    </>
  );
}
