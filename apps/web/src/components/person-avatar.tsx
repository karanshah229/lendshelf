import { initials } from '@lendshelf/core/features/shared/people';
import { cn } from '@lendshelf/core/lib/utils';

const SIZES = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-16 text-xl' } as const;

/** Initials in a circle. Decorative: the name is always written next to it. */
export function PersonAvatar({
  name,
  size = 'md',
  className,
}: {
  name: string | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-foreground',
        SIZES[size],
        className
      )}
    >
      {initials(name)}
    </span>
  );
}
