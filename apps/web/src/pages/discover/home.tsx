import { firstRunCase, setupCopy } from '@lendshelf/core/features/first-run/first-run';
import { setupCardState } from '@lendshelf/core/features/home/home';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@lendshelf/core/features/shared/hooks';
import { useMyProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { platform } from '@lendshelf/core/platform';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { useDismissedStore } from '@lendshelf/core/stores/dismissed';
import { BookPlus, Heart, UserPlus, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { Page } from '@/components/page';
import { EmptyState, ErrorState, GridSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { HomeFeed } from '@/features/home/home-feed';
import { HomeNeedsYou } from '@/features/home/home-needs-you';
import { SETUP_DISMISS_KEY, SetupCard } from '@/features/home/setup-card';
import { InstallBanner } from '@/features/pwa/install-entry';

/**
 * Home: "Is anyone waiting on me?" and "What can I borrow now?" in a page whose length doesn't
 * grow with the circle. Needs you first, the setup card for new users, then the capped feed.
 * Search and the circle are on Browse; "See all" opens the full lists.
 */
export default function HomePage() {
  const navigate = useNavigate();
  const uid = useUid();
  const { loading: loansLoading } = useNeedsYou();
  const { profile } = useMyProfile();
  const { items: myItems, loading: myItemsLoading } = useMyItems();
  const setupDismissed = useDismissedStore((s) => s.keys.includes(SETUP_DISMISS_KEY));
  const contactsPermission = useContactsStore((s) => s.permission);
  const syncError = useContactsStore((s) => s.syncError);
  const invite = useInvite();
  const { links, loading: linksLoading } = useLinks();
  const { items, networkItems, loading, error, retry } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const nameOf = useNameOf();

  const setup =
    linksLoading || myItemsLoading || loansLoading
      ? null
      : setupCardState({
          hasPeople: links.length > 0,
          hasBooks: myItems.length > 0,
          hasPickup: !!profile?.pickupNote?.trim(),
          dismissed: setupDismissed,
        });
  const firstRun = firstRunCase({
    hasAddressBook: platform().contacts.hasAddressBook,
    permission: contactsPermission,
    peopleCount: links.length,
  });
  const setupText = setupCopy({
    case: firstRun,
    permission: contactsPermission,
    syncFailed: !!syncError,
  });
  const setupCard = setup ? (
    <SetupCard
      state={setup}
      copy={setupText}
      friendNames={links.map((l) => l.displayName)}
      profileName={profile?.name ?? ''}
      pickupNote={profile?.pickupNote ?? null}
    />
  ) : null;

  const feed =
    linksLoading || loading ? (
      <GridSkeletons count={6} />
    ) : links.length === 0 && setupCard ? (
      setupCard
    ) : links.length === 0 ? (
      // The setup card was dismissed or finished: the same case copy, one primary.
      <EmptyState
        icon={Users}
        title={setupText.title ?? 'No one here yet'}
        description={setupText.body ?? undefined}
        action={
          setupText.peopleAction === 'invite' ? (
            <Button onClick={() => void invite()}>
              <UserPlus aria-hidden />
              Invite friends
            </Button>
          ) : (
            <Button onClick={() => void navigate('/contacts')}>
              {setupText.peopleActionLabel}
            </Button>
          )
        }
      />
    ) : (
      <>
        {setupCard}
        <HomeFeed
          uid={uid}
          items={items}
          networkItems={networkItems}
          requestedItemIds={requestedItemIds}
          borrowedItemIds={borrowedItemIds}
          nameOf={nameOf}
        />
        {error ? (
          <ErrorState
            message={
              items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'
            }
            action={
              <Button variant="outline" size="sm" onClick={retry}>
                Try again
              </Button>
            }
          />
        ) : networkItems.length === 0 ? (
          <EmptyState
            icon={BookPlus}
            title="Nothing shared yet"
            description="People you know haven’t shared any books yet. Add yours to get things going."
            action={
              <Button asChild>
                <Link to="/add">Add a book</Link>
              </Button>
            }
          />
        ) : null}
      </>
    );

  return (
    <Page
      title="Home"
      width="wide"
      actions={
        <Button variant="outline" asChild>
          <Link to="/wishlist">
            <Heart aria-hidden />
            Wishlist
          </Link>
        </Button>
      }
    >
      <div className="flex flex-col gap-10">
        <HomeNeedsYou />
        <InstallBanner />
        {feed}
      </div>
    </Page>
  );
}
