/**
 * Home's Needs-you section: a "Needs you  n" heading with "Loans" beside it, the most urgent
 * card in full (NeedsYouList, from the loans area), then one line to Loans for everything else:
 * "2 more need you: 1 request, 1 pickup · 3 out with friends". With no cards but loans out, the
 * heading is "On loan" and only that line shows. Hidden when there is nothing to say.
 */
import {
  HOME_MAX_CARDS,
  homeSummaryText,
  statusStripText,
} from '@lendshelf/core/features/home/home';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import { ArrowLeftRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import { Section } from '@/components/section';
import { NeedsYouList } from '@/features/loans/needs-you-list';

export function HomeNeedsYou() {
  const { cards, ledger, now } = useNeedsYou();
  const summary = homeSummaryText(
    cards.slice(HOME_MAX_CARDS),
    statusStripText(ledger.outWithFriends, ledger.withYou, now)
  );
  const show = cards.length > 0 || !!summary;

  const line = summary ? (
    <Link
      to="/loans"
      className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <ArrowLeftRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="flex-1">{summary}</span>
      <span className="sr-only">. Opens Loans</span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  ) : null;

  // NeedsYouList stays mounted even with nothing to show: it may own dialogs (an accept's
  // success dialog outlives the card it came from).
  return (
    <Section
      id="home-needs-you"
      title={cards.length || !summary ? 'Needs you' : 'On loan'}
      count={cards.length || undefined}
      seeAll={cards.length ? '/loans' : undefined}
      seeAllLabel="Loans"
      className={show ? undefined : 'hidden'}
    >
      <NeedsYouList limit={HOME_MAX_CARDS} />
      {line}
    </Section>
  );
}
