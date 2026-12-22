import { cn } from '@lendshelf/core/lib/utils';
import { useLayoutEffect, useRef, useState } from 'react';

const CLAMP: Record<number, string> = {
  3: 'line-clamp-3',
  6: 'line-clamp-6',
};

/**
 * Text cut to a few lines with "Read more" / "Show less" when it is longer. Short text is plain
 * text; only long text gets the toggle button (with aria-expanded).
 */
export function ExpandableText({
  text,
  lines = 3,
  moreHint,
  className,
}: {
  text: string;
  lines?: 3 | 6;
  /** Extra words for screen readers on "Read more", e.g. "Shows the whole review". */
  moreHint?: string;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, expanded]);

  return (
    <div className={cn('flex flex-col items-start gap-1', className)}>
      <p
        ref={ref}
        className={cn(
          'whitespace-pre-line text-sm leading-6 text-foreground/90',
          !expanded && CLAMP[lines]
        )}
      >
        {text}
      </p>
      {long || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {expanded ? 'Show less' : 'Read more'}
          {!expanded && moreHint ? <span className="sr-only">. {moreHint}</span> : null}
        </button>
      ) : null}
    </div>
  );
}
