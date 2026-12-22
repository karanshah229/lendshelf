import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '@lendshelf/core/lib/utils';

/**
 * A headed section of a summary page: a readable title, an optional count beside it and the
 * section's action (usually "See all") on the same line, then the capped preview.
 *
 *   <Section title="Lent out" count={4} seeAll="/loan-history">…</Section>
 */
export function Section({
  title,
  count,
  seeAll,
  seeAllLabel = 'See all',
  action,
  description,
  children,
  className,
  id,
}: {
  title: string;
  count?: number;
  /** Path of the full list page. */
  seeAll?: string;
  seeAllLabel?: string;
  /** Any other heading action (a button); `seeAll` wins when both are given. */
  action?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
  id?: string;
}) {
  const headingId = id ?? `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-lg font-semibold tracking-tight">
          {title}
          {count !== undefined ? (
            <span className="ml-2 text-base font-normal text-muted-foreground">{count}</span>
          ) : null}
        </h2>
        {seeAll ? <SeeAllLink to={seeAll} label={seeAllLabel} /> : action}
      </div>
      {description ? <p className="-mt-1 text-sm text-muted-foreground">{description}</p> : null}
      {children}
    </section>
  );
}

export function SeeAllLink({ to, label = 'See all' }: { to: string; label?: string }) {
  return (
    <Link
      to={to}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {label}
      <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}
