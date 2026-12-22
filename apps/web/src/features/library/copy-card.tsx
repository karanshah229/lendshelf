import type { OwnerStatus } from '@lendshelf/core/features/library/filter';
import { cn } from '@lendshelf/core/lib/utils';
import type { Item, WithId } from '@lendshelf/core/types/model';
import { Link } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { ListRow } from '@/components/list-row';

import { OwnerStatusBadge, OwnerStatusLine } from './owner-status';

export const copyPath = (itemId: string) => `/copy/${encodeURIComponent(itemId)}`;

/** Grid tile: cover, title, compact status. A real link, so it opens in a new tab too. */
export function CopyGridCard({
  item,
  status,
  className,
}: {
  item: WithId<Item>;
  status: OwnerStatus;
  className?: string;
}) {
  return (
    <Link
      to={copyPath(item.id)}
      aria-label={`${item.title}, ${status.label}`}
      className={cn(
        'group flex flex-col gap-1.5 rounded-lg p-1 outline-none transition-colors hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className
      )}
    >
      <span className="relative block">
        <BookCover uri={item.coverUrl} title={item.title} className="w-full" />
        {/* Hidden copies are dimmed so they stand apart at a glance. */}
        {status.kind === 'hidden' ? (
          <span aria-hidden className="absolute inset-0 rounded-md bg-background/40" />
        ) : null}
      </span>
      <span className="flex flex-col gap-0.5 px-0.5">
        <span className="line-clamp-2 text-[13px] font-semibold leading-4">{item.title}</span>
        <OwnerStatusLine status={status} />
      </span>
    </Link>
  );
}

/** List row: cover, title, authors, collection name, status badge. */
export function CopyListRow({
  item,
  status,
  shelfName,
}: {
  item: WithId<Item>;
  status: OwnerStatus;
  shelfName?: string;
}) {
  return (
    <ListRow
      to={copyPath(item.id)}
      leading={<BookCover uri={item.coverUrl} title={item.title} size="sm" />}
      title={item.title}
      subtitle={item.authors.join(', ') || undefined}
      meta={shelfName}
      trailing={<OwnerStatusBadge status={status} />}
    />
  );
}
