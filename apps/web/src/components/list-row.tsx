import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '@lendshelf/core/lib/utils';

/**
 * A row with a leading element (cover, avatar or icon), text and trailing content. With `to`
 * the whole row is a link; interactive trailing content goes in `action`, beside the link.
 */
export function ListRow({
  to,
  onClick,
  leading,
  title,
  subtitle,
  meta,
  trailing,
  action,
  className,
}: {
  to?: string;
  onClick?: () => void;
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const body = (
    <>
      {leading}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium">{title}</span>
        {subtitle ? (
          <span className="truncate text-sm text-muted-foreground">{subtitle}</span>
        ) : null}
        {meta ? <span className="text-sm text-muted-foreground">{meta}</span> : null}
      </div>
      {trailing}
      {to || onClick ? (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
    </>
  );
  const rowClass =
    'flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none';
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {to ? (
        <Link to={to} className={rowClass}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={rowClass}>
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 p-2">{body}</div>
      )}
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
