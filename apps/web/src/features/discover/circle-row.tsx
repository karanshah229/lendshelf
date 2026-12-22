/**
 * "Your circle" on the Browse tab: avatars, people found by the latest contacts sync first and
 * marked "New on LendShelf", then by book count, and a trailing "+ Invite".
 */
import { newOnLendShelf } from '@lendshelf/core/features/contacts/resync';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { useNow } from '@lendshelf/core/features/loans/use-needs-you';
import { joinNames, shortNames } from '@lendshelf/core/features/shared/people';
import type { LinkedOwner } from '@lendshelf/core/hooks/use-links';
import { cn } from '@lendshelf/core/lib/utils';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { UserPlus } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { PersonAvatar } from '@/components/person-avatar';
import { Section } from '@/components/section';
import { Badge } from '@/components/ui/badge';

const TILE =
  'flex w-20 shrink-0 flex-col items-center gap-1.5 rounded-lg p-1 text-center transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';

export function CircleRow({
  links,
  counts,
}: {
  links: readonly LinkedOwner[];
  counts: ReadonlyMap<string, number>;
}) {
  const invite = useInvite();
  const newOwnerIds = useContactsStore((s) => s.newOwnerIds);
  const lastSyncedAt = useContactsStore((s) => s.lastSyncedAt);
  const now = useNow();
  const fresh = useMemo(
    () => newOnLendShelf({ newOwnerIds, lastSyncedAt, now: now.getTime() }),
    [newOwnerIds, lastSyncedAt, now]
  );
  const people = useMemo(
    () =>
      [...links].sort(
        (a, b) =>
          Number(fresh.has(b.ownerId)) - Number(fresh.has(a.ownerId)) ||
          (counts.get(b.ownerId) ?? 0) - (counts.get(a.ownerId) ?? 0)
      ),
    [links, counts, fresh]
  );
  const newNames = people.filter((p) => fresh.has(p.ownerId)).map((p) => p.displayName);
  // Two friends never share a label.
  const labels = shortNames(people.map((p) => p.displayName));

  return (
    <Section
      title="Your circle"
      count={links.length || undefined}
      description={`${links.length} ${links.length === 1 ? 'friend' : 'friends'} on LendShelf`}
    >
      {newNames.length ? (
        <Badge variant="secondary">New on LendShelf: {joinNames(shortNames(newNames))}</Badge>
      ) : null}
      <ul className="-mx-1 flex gap-2 overflow-x-auto pb-1">
        {people.map((p, i) => {
          const n = counts.get(p.ownerId) ?? 0;
          const isNew = fresh.has(p.ownerId);
          return (
            <li key={p.ownerId}>
              <Link
                to={`/person/${p.ownerId}`}
                className={TILE}
                aria-label={`${p.displayName}, ${n} books${isNew ? ', new on LendShelf' : ''}`}
              >
                <PersonAvatar
                  name={p.displayName}
                  size="lg"
                  className={cn(isNew && 'ring-2 ring-primary')}
                />
                <span className="line-clamp-2 text-xs font-medium">
                  {labels[i] || p.displayName}
                </span>
                <span className="-mt-1 text-[11px] text-muted-foreground">
                  {n} {n === 1 ? 'book' : 'books'}
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => void invite()}
            className={TILE}
            aria-label="Invite friends to LendShelf"
          >
            <span className="flex size-16 items-center justify-center rounded-full border border-dashed">
              <UserPlus className="size-5 text-muted-foreground" aria-hidden />
            </span>
            <span className="text-xs font-medium">+ Invite</span>
          </button>
        </li>
      </ul>
    </Section>
  );
}
