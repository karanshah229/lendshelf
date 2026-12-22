import type { PopularEntry } from '@lendshelf/core/features/discover/use-browse-lists';
import { statusBadgeText } from '@lendshelf/core/lib/status-text';
import { cn } from '@lendshelf/core/lib/utils';
import { itemStatus, type Item, type WithId } from '@lendshelf/core/types/model';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';

import { BookRow } from './book-row';
import { StatusBadge } from '@/components/status-badge';

/** The cover grid used on every discover page: 3 across on phones, 6 on wide screens. */
export const COVER_GRID = 'grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6';

/** A cover-first card for a copy. Opens the copy page. */
export function CoverCard({
  item,
  subtitle,
  requestedByMe,
  borrowedByMe,
}: {
  item: WithId<Item>;
  subtitle?: string;
  requestedByMe?: boolean;
  borrowedByMe?: boolean;
}) {
  const status = itemStatus(item, { requestedByMe, borrowedByMe });
  return (
    <Link
      to={`/copy/${item.id}`}
      // The status is in words in the name, not only the badge colour.
      aria-label={[item.title, subtitle, statusBadgeText(status, { compact: true })]
        .filter(Boolean)
        .join(', ')}
      className="group flex flex-col gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <BookCover
        uri={item.coverUrl}
        title={item.title}
        className="w-full transition-opacity group-hover:opacity-90"
      />
      <span className="line-clamp-2 text-sm font-medium leading-tight group-hover:underline">
        {item.title}
      </span>
      {subtitle ? <span className="truncate text-xs text-muted-foreground">{subtitle}</span> : null}
      <StatusBadge status={status} compact />
    </Link>
  );
}

/** Covers in a grid, each with the owner's name and an optional Ask button under it. */
export function CoverGrid({
  items,
  subtitleOf,
  onAsk,
  askLabelOf,
  requestedItemIds,
  borrowedItemIds,
  className,
}: {
  items: readonly WithId<Item>[];
  subtitleOf?: (item: WithId<Item>) => string | undefined;
  onAsk?: (item: WithId<Item>) => void;
  /** Accessible name of each Ask button ("Ask Asha for Dune"). */
  askLabelOf?: (item: WithId<Item>) => string;
  requestedItemIds?: ReadonlySet<string>;
  borrowedItemIds?: ReadonlySet<string>;
  className?: string;
}) {
  return (
    <ul className={cn(COVER_GRID, className)}>
      {items.map((item) => (
        <li key={item.id} className="flex flex-col justify-between gap-2">
          <CoverCard
            item={item}
            subtitle={subtitleOf?.(item)}
            requestedByMe={requestedItemIds?.has(item.id)}
            borrowedByMe={borrowedItemIds?.has(item.id)}
          />
          {onAsk ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onAsk(item)}
              aria-label={askLabelOf?.(item)}
            >
              Ask
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * A headed, capped section of covers (Home's New this week and Available to borrow, Browse's
 * Available now and New this week). Hidden when there are no books.
 */
export function CoverSection({
  title,
  count,
  description,
  items,
  max,
  nameOf,
  seeAll,
  onAsk,
  requestedItemIds,
  borrowedItemIds,
}: {
  title: string;
  count?: number;
  description?: string;
  items: readonly WithId<Item>[];
  max: number;
  nameOf(uid: string): string;
  seeAll?: string;
  onAsk?: (item: WithId<Item>) => void;
  requestedItemIds?: ReadonlySet<string>;
  borrowedItemIds?: ReadonlySet<string>;
}) {
  if (!items.length) return null;
  return (
    <Section title={title} count={count} description={description} seeAll={seeAll}>
      <CoverGrid
        items={items.slice(0, max)}
        subtitleOf={(i) => nameOf(i.ownerId)}
        onAsk={onAsk}
        askLabelOf={(i) => `Ask ${nameOf(i.ownerId)} for ${i.title}`}
        requestedItemIds={requestedItemIds}
        borrowedItemIds={borrowedItemIds}
      />
    </Section>
  );
}

/** One Popular book: "3 friends have it · 1 available". */
export function PopularRow({ entry }: { entry: PopularEntry }) {
  return (
    <BookRow
      title={entry.title}
      authors={entry.authors}
      coverUrl={entry.copies.find((c) => c.coverUrl)?.coverUrl}
      to={`/book/${entry.workId}`}
      meta={`${entry.ownerCount} friends have it${entry.availableCount ? ` · ${entry.availableCount} available` : ''}`}
    />
  );
}

/** A section's "Nothing here" line when it has no books but should still say so. */
export function SectionNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
