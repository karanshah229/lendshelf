import { WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@lendshelf/core/lib/utils';
import { useOnline } from '@/lib/use-online';

export const OFFLINE_MESSAGE = 'You’re offline. Changes will sync when you’re back.';

/** A strip that says the app is offline; nothing while online. */
export function OfflineBanner({ className }: { className?: string }) {
  const online = useOnline();
  if (online) return null;
  return (
    <p
      role="status"
      className={cn(
        'flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-center text-sm font-medium text-background',
        className
      )}
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {OFFLINE_MESSAGE}
    </p>
  );
}

/**
 * Why an action is turned off, shown next to it while offline (nothing while online). Give it
 * an `id` and point the control's `aria-describedby` at it while offline.
 */
export function OfflineHint({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  const online = useOnline();
  if (online) return null;
  return (
    <p id={id} className={cn('flex items-start gap-2 text-sm text-muted-foreground', className)}>
      <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** The `aria-describedby` for a control whose `OfflineHint` has this id: set only offline. */
export function offlineDescription(online: boolean, hintId: string): string | undefined {
  return online ? undefined : hintId;
}
