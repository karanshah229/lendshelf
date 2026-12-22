import { openRowLine, requestRowLine } from '@lendshelf/core/features/loans/buckets';
import { HISTORY_PREVIEW } from '@lendshelf/core/features/loans/history';
import { notBackYetReplyMessage, openWhatsApp } from '@lendshelf/core/features/loans/messages';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import { shortName } from '@lendshelf/core/features/shared/people';
import { cn } from '@lendshelf/core/lib/utils';
import type { Loan, WithId } from '@lendshelf/core/types/model';
import { MessageCircle, PackageCheck, Send } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { Page } from '@/components/page';
import { Section } from '@/components/section';
import { ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { LedgerRow, RecentRow } from '@/features/loans/ledger-rows';
import { useLoanSheets } from '@/features/loans/loan-sheets';
import { LoansEmpty } from '@/features/loans/loans-empty';
import { NeedsYouList } from '@/features/loans/needs-you-list';
import { ButtonSpinner } from '@/features/loans/whatsapp-button';

type L = WithId<Loan>;

/** Rows shown in an open-loans section before "Show all". */
const OPEN_PREVIEW = 8;

/**
 * Loans: a summary sorted by who has to act. Needs you · Out with friends · With you · Your
 * requests · History (the latest few; "See all" opens /loan-history). Every row opens the loan.
 */
export default function LoansPage() {
  const { uid, cards, ledger, loading, error, retry, now, asOwner, asBorrower } = useNeedsYou();
  const allLoans = useMemo(() => [...asOwner, ...asBorrower], [asOwner, asBorrower]);
  const people = useLoanPeople(allLoans);
  const sheets = useLoanSheets();

  let body: ReactNode;
  if (loading) {
    body = (
      <div role="status" aria-label="Loading your loans" className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    );
  } else if (error) {
    body = (
      <ErrorState
        message="Couldn’t load your loans. Check your connection and try again."
        action={
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        }
      />
    );
  } else {
    const { outWithFriends, withYou, yourRequests, history } = ledger;
    const empty =
      !cards.length &&
      !outWithFriends.length &&
      !withYou.length &&
      !yourRequests.length &&
      !history.length;
    body = empty ? (
      <LoansEmpty />
    ) : (
      <>
        {outWithFriends.length ? (
          <OpenSection
            title="Out with friends"
            loans={outWithFriends}
            row={(l) => {
              const line = openRowLine(l, uid, people.name(l), now);
              const busy = sheets.busyId === l.id;
              return (
                <LedgerRow
                  key={l.id}
                  loan={l}
                  line={line.text}
                  danger={line.overdue}
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => sheets.confirm('gotItBack', l)}
                      aria-label={`Got ${l.title} back`}
                    >
                      {busy ? <ButtonSpinner /> : <PackageCheck aria-hidden />}
                      Got it back
                    </Button>
                  }
                />
              );
            }}
          />
        ) : null}

        {withYou.length ? (
          <OpenSection
            title="With you"
            loans={withYou}
            row={(l) => {
              const line = openRowLine(l, uid, people.name(l), now);
              const phone = people.phone(l);
              // After "Not back yet", the row offers the WhatsApp reply.
              const notBack = l.status === 'active' && !!l.notBackYetAt && !!phone;
              return (
                <LedgerRow
                  key={l.id}
                  loan={l}
                  line={line.text}
                  danger={line.overdue}
                  muted={l.status === 'returnPending'}
                  action={
                    notBack ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void openWhatsApp(
                            phone,
                            notBackYetReplyMessage({
                              ownerName: people.greetName(l),
                              title: l.title,
                            })
                          )
                        }
                        aria-label={`Message ${shortName(people.name(l))} on WhatsApp`}
                      >
                        <MessageCircle aria-hidden />
                        Message
                      </Button>
                    ) : undefined
                  }
                />
              );
            }}
          />
        ) : null}

        {yourRequests.length ? (
          <OpenSection
            title="Your requests"
            loans={yourRequests}
            row={(l) => (
              <LedgerRow key={l.id} loan={l} line={requestRowLine(l, people.name(l), now)} />
            )}
          />
        ) : null}

        {history.length ? (
          <Section title="History" count={history.length} seeAll="/loan-history">
            <div className="flex flex-col">
              {history.slice(0, HISTORY_PREVIEW).map((l) => (
                <RecentRow key={l.id} loan={l} uid={uid} name={people.name(l)} now={now} />
              ))}
            </div>
          </Section>
        ) : null}
      </>
    );
  }

  return (
    <Page
      title="Loans"
      actions={
        <Button variant="outline" asChild>
          <Link to="/pick-copy">
            <Send aria-hidden />
            Lend a book
          </Link>
        </Button>
      }
    >
      {/* Always mounted (hidden with no cards): its dialogs, e.g. "Lent to Asha", are portalled
          and outlive the last card. */}
      <Section title="Needs you" count={cards.length} className={cn(!cards.length && 'hidden')}>
        <NeedsYouList />
      </Section>
      {body}
      {sheets.element}
    </Page>
  );
}

/** An open-loans section: the first few rows, then "Show all" in place. */
function OpenSection({
  title,
  loans,
  row,
}: {
  title: string;
  loans: readonly L[];
  row(l: L): ReactNode;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? loans : loans.slice(0, OPEN_PREVIEW);
  return (
    <Section
      title={title}
      count={loans.length}
      action={
        loans.length > OPEN_PREVIEW ? (
          <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)}>
            {all ? 'Show fewer' : 'Show all'}
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col">{shown.map(row)}</div>
    </Section>
  );
}
