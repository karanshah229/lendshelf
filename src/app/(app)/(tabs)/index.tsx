import { router } from 'expo-router';
import { BookPlus, Heart, UserPlus, Users } from 'lucide-react-native';
import { View } from 'react-native';

import { EmptyState, LoadErrorState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useMyProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { HAS_ADDRESS_BOOK } from '@/lib/contacts';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { useDismissedStore } from '@lendshelf/core/stores/dismissed';

import { openContactsSettings } from '@/features/contacts/use-auto-resync';
import { firstRunCase, setupCopy } from '@lendshelf/core/features/first-run/first-run';
import { setupCardState } from '@lendshelf/core/features/home/home';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { HomeFeed } from '@/features/home/HomeFeed';
import { HomeNeedsYou } from '@/features/home/needs-you';
import { SETUP_DISMISS_KEY, SetupCard } from '@/features/home/setup-card';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@lendshelf/core/features/shared/hooks';
import { BookRowSkeletons } from '@/features/shared/ui';

/**
 * Home (UX §D4, C7; redesign of Dec 2026): "Is anyone waiting on me?" and "What can I borrow
 * now?" in a page whose length doesn't grow with the circle. Needs you (the most urgent card,
 * then one line to Loans for the rest and the loan status), the setup card for new users, then
 * the capped feed (HomeFeed). Search and the circle row are on the Browse tab; "See all" opens
 * the full lists (/browse/<list>, /wishlist).
 */
export default function HomeScreen() {
  const uid = useUid();
  const { cards, ledger, now, loading: loansLoading } = useNeedsYou();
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
  // E2a: nobody found yet (i), people found (ii), or contacts off (iii).
  const firstRun = firstRunCase({
    hasAddressBook: HAS_ADDRESS_BOOK,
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
      <BookRowSkeletons count={4} />
    ) : links.length === 0 && setupCard ? (
      setupCard
    ) : links.length === 0 ? (
      // The setup card was dismissed or finished: same case copy, one primary (E2a).
      <EmptyState
        icon={Users}
        title={setupText.title ?? 'No one here yet'}
        description={setupText.body ?? undefined}
      >
        {setupText.peopleAction === 'invite' ? (
          <Button className="min-h-12" onPress={() => void invite()}>
            <Icon as={UserPlus} size={16} className="text-primary-foreground" />
            <Text>Invite friends</Text>
          </Button>
        ) : setupText.peopleAction === 'openSettings' ? (
          <Button className="min-h-12" onPress={openContactsSettings}>
            <Text>{setupText.peopleActionLabel}</Text>
          </Button>
        ) : (
          <Button className="min-h-12" onPress={() => router.push('/contacts')}>
            <Text>{setupText.peopleActionLabel}</Text>
          </Button>
        )}
      </EmptyState>
    ) : (
      <>
        {setupCard ? <View className="pb-8">{setupCard}</View> : null}
        <HomeFeed
          uid={uid}
          items={items}
          networkItems={networkItems}
          requestedItemIds={requestedItemIds}
          borrowedItemIds={borrowedItemIds}
          nameOf={nameOf}
        />
        {error ? (
          <LoadErrorState
            title={items.length ? 'Some books couldn’t load' : 'Couldn’t load your circle’s books'}
            onRetry={retry}
          />
        ) : networkItems.length === 0 ? (
          <EmptyState
            icon={BookPlus}
            title="Nothing shared yet"
            description="People you know haven’t shared any books yet. Add yours to get things going."
          >
            <Button onPress={() => router.push('/add')}>
              <Text>Add a book</Text>
            </Button>
          </EmptyState>
        ) : null}
      </>
    );

  return (
    <Screen
      safeBottom={false}
      header={
        <ScreenHeader
          large
          title="Home"
          className="pb-1"
          right={
            <Button
              variant="ghost"
              size="icon"
              className="h-12 w-12 rounded-full"
              onPress={() => router.push('/wishlist')}
              accessibilityLabel="Wishlist"
              hitSlop={4}
            >
              <Icon as={Heart} size={20} />
            </Button>
          }
        />
      }
    >
      <View className="w-full max-w-2xl self-center">
        {/* Reading order (F8): Needs you and its summary line → setup card → feed. */}
        <HomeNeedsYou
          cards={cards}
          outWithFriends={ledger.outWithFriends}
          withYou={ledger.withYou}
          now={now}
        />
        {/* Space before the feed only when the top section shows something. */}
        {cards.length || ledger.outWithFriends.length || ledger.withYou.length ? (
          <View className="h-6" />
        ) : null}
        {feed}
      </View>
    </Screen>
  );
}
