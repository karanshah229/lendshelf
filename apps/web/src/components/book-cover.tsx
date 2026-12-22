import { BookOpen } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@lendshelf/core/lib/utils';

const SIZES = {
  xs: { box: 'w-10', icon: 'size-4', text: 'text-[8px]' },
  sm: { box: 'w-14', icon: 'size-5', text: 'text-[9px]' },
  md: { box: 'w-24', icon: 'size-7', text: 'text-[11px]' },
  lg: { box: 'w-40', icon: 'size-10', text: 'text-sm' },
} as const;

export type CoverSize = keyof typeof SIZES;

/** Open Library L covers are about 5× heavier than M; use M everywhere but the large cover. */
export function coverUriForSize(uri: string, size: CoverSize): string {
  if (size === 'lg') return uri;
  return uri.replace(/(covers\.openlibrary\.org\/b\/(?:id|isbn|olid)\/[^/]+)-L\.jpg$/, '$1-M.jpg');
}

/**
 * A 2:3 book cover with a placeholder showing the title when there's no image or it fails.
 * Decorative: the title is always written next to it, so screen readers skip it.
 */
export function BookCover({
  uri,
  title,
  size = 'md',
  className,
}: {
  uri?: string | null;
  title?: string;
  size?: CoverSize;
  /** Overrides the width (e.g. `w-full` in a grid); the height follows the 2:3 ratio. */
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const s = SIZES[size];
  const showImage = !!uri && !failed;
  return (
    <div
      aria-hidden
      className={cn(
        'relative aspect-[2/3] shrink-0 overflow-hidden rounded-md border bg-muted shadow-sm',
        s.box,
        className
      )}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-1.5 text-center text-muted-foreground">
        <BookOpen className={s.icon} />
        {title && size !== 'xs' ? (
          <span className={cn('line-clamp-3 font-medium leading-tight', s.text)}>{title}</span>
        ) : null}
      </div>
      {showImage ? (
        <img
          src={coverUriForSize(uri, size)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </div>
  );
}
