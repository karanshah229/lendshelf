import {
  filterPersonItems,
  personFilterOptions,
  showPersonSearch,
  type PersonFilter,
} from '@lendshelf/core/features/person/filter';
import { groupItemsByShelf } from '@lendshelf/core/features/person/group-by-shelf';
import { useBorrowedItemIds, useRequestedItemIds } from '@lendshelf/core/features/shared/hooks';
import { shortName } from '@lendshelf/core/features/shared/people';
import { openWhatsApp } from '@lendshelf/core/features/shared/whatsapp-open';
import { useProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useOwnerItems } from '@lendshelf/core/hooks/use-items';
import { useDisplayName, useLinkMap, useLinks } from '@lendshelf/core/hooks/use-links';
import { usePublicShelves } from '@lendshelf/core/hooks/use-shelves';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { addBooksMessage, greeting } from '@lendshelf/core/lib/whatsapp';
import { Library, MessageCircle, Search, UserRound, UserX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import { Page } from '@/components/page';
import { PersonAvatar } from '@/components/person-avatar';
import { Section } from '@/components/section';
import { EmptyState, GridSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CoverGrid } from '@/features/discover/cover-grid';
import { ListFilterBar } from '@/features/discover/list-filter-bar';
import { PersonReading } from '@/features/reading/person-reading';

/** A contact's public collections and shared copies, and what they're reading. */
export default function PersonPage() {
  const { uid: personId = '' } = useParams();
  const me = useUid();
  const { loading: linksLoading } = useLinks();
  const link = useLinkMap().get(personId);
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
      <Page title="You" back>
        <EmptyState
          icon={UserRound}
          title="This is you"
          description="Your own books live in the My books tab."
          action={
            <Button asChild>
              <Link to="/my-books">Go to My books</Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const loading = linksLoading || (canSee && (shelvesLoading || itemsLoading));
  // Greet by their own profile first name, never the name saved in my contacts.
  const message = () =>
    link &&
    void openWhatsApp(
      link.ownerPhone,
      `${greeting(link.profileName ?? profile?.name)} Saw your books on LendShelf.`
    );
  // Someone who shares nothing yet gets a one-click nudge.
  const nudge = () =>
    link && void openWhatsApp(link.ownerPhone, addBooksMessage(link.profileName ?? profile?.name));
  const short = shortName(name) || name;

  return (
    <Page title={name} back width="wide">
      <div className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:gap-12">
        <aside className="flex flex-col gap-8 lg:sticky lg:top-8 lg:self-start">
          <Card className="items-center gap-3 text-center">
            <PersonAvatar name={name} size="lg" />
            <div className="flex flex-col gap-0.5">
              <span className="text-xl font-bold tracking-tight">{name}</span>
              {link ? (
                <span className="text-sm text-muted-foreground">
                  {formatPhone(link.ownerPhone)}
                </span>
              ) : null}
              {link?.contactName && link.profileName && link.contactName !== link.profileName ? (
                <span className="text-xs text-muted-foreground">
                  On LendShelf as {link.profileName}
                </span>
              ) : null}
            </div>
            {profile?.pickupNote ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-sm">
                <span className="font-medium">Pickup: </span>
                {profile.pickupNote}
              </p>
            ) : null}
            {canSee && !loading ? (
              <dl className="flex gap-6 pt-1">
                <Stat value={items.length} label={items.length === 1 ? 'book' : 'books'} />
                <Stat value={availableCount} label="to borrow" />
                <Stat
                  value={shelves.length}
                  label={shelves.length === 1 ? 'collection' : 'collections'}
                />
              </dl>
            ) : null}
            {link ? (
              <Button variant="outline" className="mt-1 w-full" onClick={message}>
                <MessageCircle aria-hidden />
                Message on WhatsApp
              </Button>
            ) : null}
          </Card>
          {canSee && personId ? <PersonReading uid={personId} /> : null}
        </aside>

        <div className="flex min-w-0 flex-col gap-8">
          {loading ? (
            <GridSkeletons count={6} />
          ) : !canSee ? (
            <EmptyState
              icon={UserX}
              title="Not in your contacts"
              description="You can see someone’s books once their number is saved in your contacts and your contacts are synced."
              action={
                <Button variant="outline" asChild>
                  <Link to="/contacts">Sync contacts</Link>
                </Button>
              }
            />
          ) : !items.length ? (
            <EmptyState
              icon={Library}
              title="No shared books yet"
              description={`${short} hasn’t shared any books with contacts yet.`}
              action={
                <Button onClick={nudge} aria-label={`Nudge ${short} on WhatsApp`}>
                  <MessageCircle aria-hidden />
                  {`Nudge ${short}`}
                </Button>
              }
            />
          ) : (
            <>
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
                  <Section
                    key={g.shelfId}
                    id={`shelf-${g.shelfId}`}
                    title={g.name ?? 'Other books'}
                    count={g.items.length}
                  >
                    <CoverGrid
                      items={g.items}
                      requestedItemIds={requestedItemIds}
                      borrowedItemIds={borrowedItemIds}
                      className="lg:grid-cols-5"
                    />
                  </Section>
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
                  action={
                    filtering ? (
                      <Button variant="outline" onClick={clearFilters}>
                        {query.trim() ? 'Clear search' : 'Show all books'}
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </>
          )}
        </div>
      </div>
    </Page>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse items-center">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
