/**
 * "Who has it" on the Book page: my copies first, then contacts' copies ranked by availability,
 * each with the owner, edition, status and a quick "Ask". Copies filed under another catalogue
 * record of the same book say "Other edition".
 */
import type { CircleCopy } from '@lendshelf/core/features/book/circle-copies';
import { editionSummary } from '@lendshelf/core/features/copy/edition';
import { statusBadgeText } from '@lendshelf/core/lib/status-text';
import type { Item, WithId } from '@lendshelf/core/types/model';
import { Heart, Users } from 'lucide-react';

import { ListRow } from '@/components/list-row';
import { PersonAvatar } from '@/components/person-avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/status-badge';

export function CircleCopiesList({
  mine,
  others,
  nameOf,
  myName,
  onAsk,
}: {
  mine: CircleCopy<WithId<Item>>[];
  others: CircleCopy<WithId<Item>>[];
  nameOf(ownerId: string): string;
  myName: string;
  onAsk(copy: CircleCopy<WithId<Item>>): void;
}) {
  const all = [...mine, ...others];
  if (!all.length) return null;

  return (
    <ul className="flex flex-col divide-y rounded-xl border">
      {all.map((c) => {
        const name = c.isMine ? 'You' : nameOf(c.item.ownerId);
        const edition = [c.otherEdition ? 'Other edition' : null, editionSummary(c.item)]
          .filter(Boolean)
          .join(' · ');
        const canAsk = !c.isMine && c.status.kind === 'available';
        return (
          <li key={c.item.id} className="p-1 pr-3">
            <ListRow
              to={`/copy/${c.item.id}`}
              leading={<PersonAvatar name={c.isMine ? myName : name} />}
              title={
                <>
                  {name}
                  {/* Status and edition in words for screen readers, not only the badge. */}
                  <span className="sr-only">, {statusBadgeText(c.status)}</span>
                </>
              }
              meta={
                <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <StatusBadge status={c.status} />
                  {edition ? <span className="truncate text-xs">{edition}</span> : null}
                </span>
              }
              action={
                canAsk ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onAsk(c)}
                    aria-label={`Ask ${name} to borrow it`}
                  >
                    Ask
                  </Button>
                ) : null
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

export function NoCopiesCard({
  wishlisted,
  onAddToWishlist,
  saving,
}: {
  wishlisted: boolean;
  onAddToWishlist?(): void;
  saving?: boolean;
}) {
  return (
    <Card className="items-center gap-3 px-6 py-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted">
        <Users className="size-5 text-muted-foreground" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-semibold">No one in your circle has this yet</p>
        <p className="text-sm text-muted-foreground">
          {wishlisted
            ? 'It’s on your wishlist. We’ll tell you when someone you know adds it.'
            : 'We’ll tell you when someone you know adds it.'}
        </p>
      </div>
      {!wishlisted && onAddToWishlist ? (
        <Button onClick={onAddToWishlist} disabled={saving}>
          <Heart aria-hidden />
          Add to wishlist
        </Button>
      ) : null}
    </Card>
  );
}
