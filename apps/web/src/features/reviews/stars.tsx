import { starFills } from '@lendshelf/core/features/reviews/review-logic';
import { cn } from '@lendshelf/core/lib/utils';
import type { Rating } from '@lendshelf/core/types/model';
import { Star } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';

/**
 * Star colours: filled amber-600 in light (3:1 on white), amber-500 in dark; empty stars are an
 * outline in muted-foreground, so they differ by shape as well as colour.
 */
const FILLED = 'text-amber-600 dark:text-amber-500';
const EMPTY = 'text-muted-foreground';

/** Read-only star row; supports half stars for averages. */
export function Stars({
  value,
  size = 14,
  className,
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  const fills = starFills(value);
  return (
    <span
      role="img"
      aria-label={`${value} out of 5 stars`}
      className={cn('inline-flex items-center gap-0.5', className)}
    >
      {fills.map((fill, i) => (
        <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
          <Star
            aria-hidden
            className={cn('absolute inset-0', EMPTY)}
            style={{ width: size, height: size }}
            fill="transparent"
            strokeWidth={1.5}
          />
          {fill > 0 ? (
            <span
              className="absolute left-0 top-0 h-full overflow-hidden"
              style={{ width: fill === 1 ? size : size / 2 }}
            >
              <Star
                aria-hidden
                className={FILLED}
                style={{ width: size, height: size }}
                fill="currentColor"
                strokeWidth={0}
              />
            </span>
          ) : null}
        </span>
      ))}
    </span>
  );
}

const RATINGS = [1, 2, 3, 4, 5] as const;

/**
 * Interactive 1–5 star picker: a radio group, so arrow keys move between stars and the chosen
 * one is announced as "4 stars, checked".
 */
export function StarPicker({
  value,
  onChange,
  size = 36,
  disabled,
  labelledBy,
}: {
  value: number;
  onChange(rating: Rating): void;
  size?: number;
  disabled?: boolean;
  /** id of the visible label for the group. */
  labelledBy?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent, from: number) => {
    const delta =
      e.key === 'ArrowRight' || e.key === 'ArrowUp'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? -1
          : 0;
    if (!delta) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, from + delta)) as Rating;
    onChange(next);
    refs.current[next - 1]?.focus();
  };
  // Only one star is in the tab order: the chosen one, or the first when none is.
  const tabStop = value >= 1 && value <= 5 ? value : 1;
  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : 'Rating'}
      aria-labelledby={labelledBy}
      className="flex items-center"
    >
      {RATINGS.map((n) => {
        const on = n <= value;
        return (
          <button
            key={n}
            ref={(el) => {
              refs.current[n - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={n === value}
            aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
            tabIndex={n === tabStop ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(n)}
            onKeyDown={(e) => move(e, n)}
            className="flex size-12 items-center justify-center rounded-md transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 disabled:opacity-50"
          >
            <Star
              aria-hidden
              style={{ width: size, height: size }}
              strokeWidth={1.5}
              className={on ? FILLED : EMPTY}
              fill={on ? 'currentColor' : 'transparent'}
            />
          </button>
        );
      })}
    </div>
  );
}
