import type { FilterOption } from '@lendshelf/core/features/shared/filter-option';
import { cn } from '@lendshelf/core/lib/utils';
import { Search, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/**
 * Search box plus one row of filter chips, at the top of every full list page (New this week,
 * Available now, Popular, Wishlist, a friend's books). Chips are optional: pass `options` with
 * `selected` and `onSelect`. Picking the selected chip again keeps it selected.
 */
export function ListFilterBar<K extends string>({
  query,
  onQueryChange,
  placeholder,
  options,
  selected,
  onSelect,
  filterLabel,
  className,
}: {
  query: string;
  onQueryChange(q: string): void;
  /** Also the search box's accessible name, e.g. "Search by title, author or friend". */
  placeholder: string;
  options?: readonly FilterOption<K>[];
  selected?: K;
  onSelect?(key: K): void;
  /** Accessible name of the chip row, e.g. "Show books from". */
  filterLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-center', className)}>
      <div className="relative sm:max-w-sm sm:flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.preventDefault();
              onQueryChange('');
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          className="pl-9 pr-10 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full"
            onClick={() => onQueryChange('')}
            aria-label="Clear search"
          >
            <X aria-hidden />
          </Button>
        ) : null}
      </div>
      {options?.length && onSelect ? (
        <ToggleGroup
          type="single"
          value={selected}
          // Radix lets a single toggle be switched off (value ''); a filter always has one chip on.
          onValueChange={(v) => {
            if (v) onSelect(v as K);
          }}
          aria-label={filterLabel}
          className="max-w-full flex-wrap justify-start"
        >
          {options.map((o) => (
            <ToggleGroupItem key={o.key} value={o.key}>
              {o.label}
              {o.count !== undefined ? (
                <span className="tabular-nums text-muted-foreground">{o.count}</span>
              ) : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
    </div>
  );
}
