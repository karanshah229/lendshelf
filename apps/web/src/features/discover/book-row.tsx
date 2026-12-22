import type { ReactNode } from 'react';

import { BookCover } from '@/components/book-cover';
import { ListRow } from '@/components/list-row';

/** A list row for a Book: cover, title, authors, a meta line and badges. Links to `to`. */
export function BookRow({
  title,
  authors,
  coverUrl,
  meta,
  badge,
  to,
  action,
}: {
  title: string;
  authors?: readonly string[];
  coverUrl?: string | null;
  /** Line under the authors (owner names, availability, dates). */
  meta?: ReactNode;
  badge?: ReactNode;
  to?: string;
  /** A button beside the row (e.g. Ask). */
  action?: ReactNode;
}) {
  return (
    <ListRow
      to={to}
      leading={<BookCover uri={coverUrl} title={title} size="sm" />}
      title={title}
      subtitle={authors?.length ? authors.join(', ') : undefined}
      meta={
        meta || badge ? (
          <span className="flex flex-col gap-1">
            {meta}
            {badge ? <span className="flex flex-wrap gap-1.5">{badge}</span> : null}
          </span>
        ) : undefined
      }
      action={action}
    />
  );
}

/** Rows stacked with a little space between. */
export function BookRows({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1">{children}</div>;
}
