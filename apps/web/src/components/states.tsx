import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@lendshelf/core/lib/utils';

import { Skeleton } from './ui/misc';

/** An empty list or first-run state: icon, title, text and an optional action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center',
        className
      )}
    >
      {Icon ? (
        <span className="flex size-12 items-center justify-center rounded-full bg-muted">
          <Icon className="size-6 text-muted-foreground" aria-hidden />
        </span>
      ) : null}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="font-medium">{title}</p>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** A load error with an optional retry. */
export function ErrorState({
  message = 'Couldn’t load this. Check your connection and try again.',
  action,
}: {
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border px-6 py-8 text-center"
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}

/** Field-level error text, announced as it appears. */
export function FieldError({ children, id }: { children?: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

/** One focusable "Loading" group of skeleton rows (WCAG 4.1.3). */
export function RowSkeletons({ count = 3, cover = true }: { count?: number; cover?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          {cover ? (
            <Skeleton className="aspect-[2/3] w-14 shrink-0" />
          ) : (
            <Skeleton className="size-10 rounded-full" />
          )}
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeleton covers for a grid of books. */
export function GridSkeletons({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6"
    >
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[2/3] w-full" />
      ))}
    </div>
  );
}

/** A full-page centred spinner (first load). */
export function PageLoading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-[50dvh] items-center justify-center"
    >
      <span className="size-6 animate-spin rounded-full border-2 border-muted-foreground border-r-transparent" />
    </div>
  );
}
