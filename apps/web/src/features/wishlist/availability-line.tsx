import type { Availability } from '@lendshelf/core/features/wishlist/availability';
import { cn } from '@lendshelf/core/lib/utils';

const DOT = {
  available: 'bg-emerald-500',
  lent: 'bg-amber-500',
  mine: 'bg-sky-500',
  none: 'bg-muted-foreground/40',
} as const;

/** Coloured dot and one line of availability text ("Available from Asha"). */
export function AvailabilityLine({ availability }: { availability: Availability }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[availability.tone])} />
      <span
        className={cn(
          'line-clamp-2 text-xs',
          availability.tone === 'available'
            ? 'font-medium text-emerald-700 dark:text-emerald-400'
            : 'text-muted-foreground'
        )}
      >
        {availability.text}
      </span>
    </span>
  );
}
