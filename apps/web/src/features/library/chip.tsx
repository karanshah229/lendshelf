import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@lendshelf/core/lib/utils';

/** The pill look shared by chip buttons and chip links (e.g. "Manage"). */
export function chipClass(selected?: boolean, className?: string): string {
  return cn(
    'inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
    selected
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-background text-foreground hover:bg-accent dark:bg-input/30',
    className
  );
}

export interface ChipProps extends Omit<ComponentProps<'button'>, 'children'> {
  label: string;
  selected?: boolean;
  icon?: LucideIcon;
  /** Small number after the label. */
  count?: number;
}

/**
 * Pill-shaped toggle for collection switchers, filters and option pickers. `aria-pressed` says
 * whether it is on, so the choice isn't carried by colour alone.
 */
export function Chip({ label, selected, icon: Icon, count, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={!!selected}
      className={chipClass(selected, className)}
      {...props}
    >
      {Icon ? (
        <Icon
          aria-hidden
          className={cn('size-3.5', selected ? 'text-primary-foreground' : 'text-muted-foreground')}
        />
      ) : null}
      {label}
      {count !== undefined ? (
        <span
          className={cn(
            'text-xs tabular-nums',
            selected ? 'text-primary-foreground/70' : 'text-muted-foreground'
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
