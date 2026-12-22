import { cn } from '@lendshelf/core/lib/utils';
import type { LucideIcon } from 'lucide-react';

const TONES = {
  success: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  warning: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  info: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  muted: 'bg-muted text-muted-foreground',
} as const;

/** The copy's state in words, with a tinted icon: "Available to borrow", "Out · back 12 Dec". */
export function StatusHero({
  icon: Icon,
  tone,
  title,
  detail,
}: {
  icon: LucideIcon;
  tone: keyof typeof TONES;
  title: string;
  detail?: string | null;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          TONES[tone]
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-semibold">{title}</p>
        {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
      </div>
    </div>
  );
}
