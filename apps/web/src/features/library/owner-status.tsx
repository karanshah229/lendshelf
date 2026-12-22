import type { OwnerStatus } from '@lendshelf/core/features/library/filter';
import { cn } from '@lendshelf/core/lib/utils';
import { CircleCheck, Clock, Eye, EyeOff, Lock, type LucideIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';

const ICONS: Record<OwnerStatus['kind'], LucideIcon> = {
  available: CircleCheck,
  lent: Clock,
  hidden: EyeOff,
  visibleOnly: Eye,
  private: Lock,
};

const BADGE_VARIANT = {
  success: 'success',
  lent: 'warning',
  overdue: 'destructive',
  muted: 'secondary',
} as const;

const TEXT_TONE = {
  success: 'text-emerald-700 dark:text-emerald-400',
  lent: 'text-amber-700 dark:text-amber-400',
  overdue: 'text-destructive',
  muted: 'text-muted-foreground',
} as const;

/** Badge for list rows: "Available", "Out · back 12 Dec", "Hidden", … */
export function OwnerStatusBadge({ status }: { status: OwnerStatus }) {
  return <Badge variant={BADGE_VARIANT[status.tone]}>{status.label}</Badge>;
}

/** Compact icon + short label for grid cards. */
export function OwnerStatusLine({
  status,
  className,
}: {
  status: OwnerStatus;
  className?: string;
}) {
  const tone = TEXT_TONE[status.tone];
  const Icon = ICONS[status.kind];
  return (
    <span className={cn('flex items-center gap-1', className)}>
      <Icon aria-hidden className={cn('size-3 shrink-0', tone)} />
      <span className={cn('text-xs font-medium', tone)}>{status.short}</span>
    </span>
  );
}
