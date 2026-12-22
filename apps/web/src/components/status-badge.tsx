import { isOverdue } from '@lendshelf/core/lib/dates';
import { statusBadgeText } from '@lendshelf/core/lib/status-text';
import type { ItemStatus } from '@lendshelf/core/types/model';

import { Badge } from '@/components/ui/badge';

const VARIANT = {
  available: 'success',
  requested: 'warning',
  notLendable: 'outline',
  hidden: 'outline',
} as const;

/**
 * A copy's status as contacts see it: "Available", "Lent · back 12 Dec", "With you · …",
 * "Requested", "Not lending". The colour only repeats the words.
 */
export function StatusBadge({
  status,
  compact,
  owner,
  className,
}: {
  status: ItemStatus;
  compact?: boolean;
  owner?: boolean;
  className?: string;
}) {
  const variant =
    status.kind === 'lent'
      ? isOverdue(status.dueDate)
        ? 'destructive'
        : 'secondary'
      : VARIANT[status.kind];
  return (
    <Badge variant={variant} className={className}>
      {statusBadgeText(status, { compact, owner })}
    </Badge>
  );
}
