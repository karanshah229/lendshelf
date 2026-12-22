import { router, useLocalSearchParams } from 'expo-router';
import { Library, MessageCircle, Search, UserRound, UserX } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useOwnerItems } from '@lendshelf/core/hooks/use-items';
import { useDisplayName, useLinkMap, useLinks } from '@lendshelf/core/hooks/use-links';
import { usePublicShelves } from '@lendshelf/core/hooks/use-shelves';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { addBooksMessage, greeting } from '@lendshelf/core/lib/whatsapp';

import { WhatsAppButton } from '@/features/loans/loan-sheets';
import {
  filterPersonItems,
  personFilterOptions,
  showPersonSearch,
  type PersonFilter,
} from '@lendshelf/core/features/person/filter';
import { groupItemsByShelf } from '@lendshelf/core/features/person/group-by-shelf';
import { PersonReading } from '@/features/reading/PersonReading';
import { CoverGrid } from '@/features/shared/CoverCard';
import { useBorrowedItemIds, useRequestedItemIds } from '@lendshelf/core/features/shared/hooks';
import { ListFilterBar } from '@/features/shared/list-filter-bar';
import { PersonAvatar, SectionHeader } from '@/features/shared/ui';
import { shortName } from '@lendshelf/core/features/shared/people';
import { openWhatsApp } from '@lendshelf/core/features/shared/whatsapp-open';

/** A contact's public collections and shared copies (SPEC §6). */
export default function PersonScreen() {
  const { uid: personId } = useLocalSearchParams<{ uid: string }>();
  const me = useUid();
  const { loading: linksLoading } = useLinks();
  const link = useLinkMap().get(personId ?? '');
  const name = useDisplayName(personId);
  const { profile } = useProfile(personId);
  const canSee = !!link;
  const { shelves, loading: shelvesLoading } = usePublicShelves(canSee ? personId : null);
  const { items, loading: itemsLoading } = useOwnerItems(canSee ? personId : null);
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PersonFilter>('all');

  const filterOptions = useMemo(() => personFilterOptions(items), [items]);
  const availableCount = filterOptions[1]?.count ?? 0;
  const searchable = showPersonSearch(items.length);
  const filtering = searchable && (!!query.trim() || filter !== 'all');
  // Groups keep the owner's shelf order; a group with nothing left in it drops out.
  const groups = useMemo(
    () =>
      groupItemsByShelf(shelves, searchable ? filterPersonItems(items, { query, filter }) : items),
    [items, shelves, filter, query, searchable]
  );
  const clearFilters = () => {
    setQuery('');
    setFilter('all');
  };

  if (personId === me) {
    return (
      <Screen header={<ScreenHeader title="You" />}>
        <EmptyState
          icon={UserRound}
          title="This is you"
          description="Your own books live in the My books tab."
        >
          <Button onPress={() => router.navigate('/my-books')}>
            <Text>Go to My books</Text>
          </Button>
        </EmptyState>
      </Screen>
    );
  }

  const loading = linksLoading || (canSee && (shelvesLoading || itemsLoading));
  const message = () =>
    link &&
    // F6/R21: greet by their own profile first name, never the name saved in my contacts.
    openWhatsApp(
      link.ownerPhone,
      `${greeting(link.profileName ?? profile?.name)} Saw your books on LendShelf.`
    );
  // E2: someone who shares nothing yet gets a one-tap nudge. My own WhatsApp sends it, if I do.
  const nudge = () =>
    link && openWhatsApp(link.ownerPhone, addBooksMessage(link.profileName ?? profile?.name));
  const short = shortName(name) || name;

  return (
    <Screen header={<ScreenHeader title={name} />}>
      <View className="w-full max-w-2xl gap-6 self-center">
        <Card className="items-center gap-3 px-6 py-6">
          <PersonAvatar name={name} size="lg" />
          <View className="items-center gap-0.5">
            <Text className="text-xl font-bold tracking-tight">{name}</Text>
            {link ? (
              <Text className="text-sm text-muted-foreground">{formatPhone(link.ownerPhone)}</Text>
            ) : null}
            {link?.contactName && link.profileName && link.contactName !== link.profileName ? (
              <Text className="text-xs text-muted-foreground">
                On LendShelf as {link.profileName}
              </Text>
            ) : null}
          </View>
          {profile?.pickupNote ? (
            <View className="rounded-lg bg-muted px-3 py-2">
              <Text className="text-center text-sm">
                <Text className="text-sm font-medium">Pickup: </Text>
                {profile.pickupNote}
              </Text>
            </View>
          ) : null}
          {canSee && !loading ? (
            <View className="flex-row gap-6 pt-1">
              <View className="items-center">
                <Text className="text-lg font-semibold">{items.length}</Text>
                <Text className="text-xs text-muted-foreground">
                  {items.length === 1 ? 'book' : 'books'}
                </Text>
              </View>
              <View className="items-center">
                <Text className="text-lg font-semibold">{availableCount}</Text>
                <Text className="text-xs text-muted-foreground">to borrow</Text>
              </View>
              <View className="items-center">
                <Text className="text-lg font-semibold">{shelves.length}</Text>
                <Text className="text-xs text-muted-foreground">
                  {shelves.length === 1 ? 'collection' : 'collections'}
                </Text>
              </View>
            </View>
          ) : null}
          {link ? (
            <Button variant="outline" className="mt-1 w-full" onPress={message}>
              <Icon as={MessageCircle} size={16} />
              <Text>Message on WhatsApp</Text>
            </Button>
          ) : null}
        </Card>

        {canSee && personId ? <PersonReading uid={personId} /> : null}

        {loading ? (
          <View className="-mx-1.5 flex-row flex-wrap">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View key={i} className="mb-4 w-1/3 gap-2 px-1.5">
                <Skeleton className="aspect-[2/3] w-full rounded-md" />
                <Skeleton className="h-3 w-3/4" />
              </View>
            ))}
          </View>
        ) : !canSee ? (
          <EmptyState
            icon={UserX}
            title="Not in your contacts"
            description="You can see someone’s books once their number is saved in your phone and your contacts are synced."
          >
            <Button variant="outline" onPress={() => router.push('/contacts')}>
              <Text>Sync contacts</Text>
            </Button>
          </EmptyState>
        ) : !items.length ? (
          <EmptyState
            icon={Library}
            title="No shared books yet"
            description={`${short} hasn’t shared any books with contacts yet.`}
          >
            <WhatsAppButton
              label={`Nudge ${short}`}
              accessibilityLabel={`Nudge ${short} on WhatsApp`}
              size="default"
              onPress={nudge}
            />
          </EmptyState>
        ) : (
          <View className="gap-4">
            {searchable ? (
              <ListFilterBar<PersonFilter>
                query={query}
                onQueryChange={setQuery}
                placeholder={`Search ${short}’s books`}
                options={filterOptions}
                selected={filter}
                onSelect={setFilter}
                filterLabel={`Show ${short}’s books`}
              />
            ) : null}

            {groups.length ? (
              groups.map((g) => (
                <View key={g.shelfId}>
                  <SectionHeader title={g.name ?? 'Other books'} count={g.items.length} />
                  <CoverGrid
                    items={g.items}
                    requestedItemIds={requestedItemIds}
                    borrowedItemIds={borrowedItemIds}
                  />
                </View>
              ))
            ) : (
              <EmptyState
                icon={Search}
                title="No books match"
                description={
                  query.trim()
                    ? 'Try a different title or author.'
                    : `${short} has nothing available to borrow right now.`
                }
              >
                {filtering ? (
                  <Button variant="outline" onPress={clearFilters}>
                    <Text>{query.trim() ? 'Clear search' : 'Show all books'}</Text>
                  </Button>
                ) : null}
              </EmptyState>
            )}
          </View>
        )}
      </View>
    </Screen>
  );
}
