import { Check, Plus } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';

import type { SavedResult } from './confirm-step';

/** Shown after saving: what was added, then add more or close. */
export function AddedStep({
  result,
  onAddMore,
  onDone,
}: {
  result: SavedResult;
  onAddMore(): void;
  onDone(): void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const title =
    result.count === 1
      ? `“${result.titles[0] ?? 'Your book'}” is on your shelf`
      : `${result.count} books added`;
  // The Save button that led here is gone: move focus to the result so it is read out
  // (WCAG 2.4.3, 4.1.3).
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="flex flex-col items-center gap-8 py-10">
      <div className="flex flex-col items-center gap-5 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500/15">
          <Check aria-hidden className="size-8 text-emerald-600 dark:text-emerald-400" />
        </span>
        <div className="flex flex-col items-center gap-1.5">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-bold tracking-tight outline-none">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">Added to {result.shelfName}.</p>
        </div>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-2">
        <Button size="lg" onClick={onDone}>
          Done
        </Button>
        <Button size="lg" variant="outline" onClick={onAddMore}>
          <Plus aria-hidden />
          Add more books
        </Button>
      </div>
    </div>
  );
}
