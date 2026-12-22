import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Card } from '@/components/ui/card';
import { cn } from '@lendshelf/core/lib/utils';

/** A card of settings rows, separated by lines. */
export function SettingsCard({ children, className }: { children: ReactNode; className?: string }) {
  return <Card className={cn('gap-0 divide-y overflow-hidden p-0', className)}>{children}</Card>;
}

/**
 * A settings row: icon, label, optional detail, and a chevron when it opens something.
 * `to` makes it a link (opens in a new tab too); `onClick` a button; neither, plain text.
 */
export function SettingsRow({
  icon: Icon,
  label,
  detail,
  to,
  onClick,
  disabled,
  right,
}: {
  icon: LucideIcon;
  label: string;
  detail?: ReactNode;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  right?: ReactNode;
}) {
  const interactive = !!to || !!onClick;
  const body = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {detail ? <span className="text-xs text-muted-foreground">{detail}</span> : null}
      </span>
      {right ??
        (interactive ? (
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        ) : null)}
    </>
  );
  const rowClass =
    'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-60';
  if (to) {
    return (
      <Link to={to} className={rowClass}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={rowClass}>
        {body}
      </button>
    );
  }
  return <div className="flex w-full items-center gap-3 px-4 py-3">{body}</div>;
}
