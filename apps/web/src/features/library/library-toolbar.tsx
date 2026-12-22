import {
  ALL_SHELVES,
  type LibraryCounts,
  type QuickFilter,
  type ShelfFilter,
} from '@lendshelf/core/features/library/filter';
import type { Shelf, WithId } from '@lendshelf/core/types/model';
import { FolderCog, LayoutGrid, List, Lock, Search, X } from 'lucide-react';
import { Link } from 'react-router';

import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import { Chip, chipClass } from './chip';
import type { LibraryView } from './library-params';

export interface LibraryToolbarProps {
  shelves: WithId<Shelf>[];
  shelfId: ShelfFilter;
  onShelfChange(id: ShelfFilter): void;
  totalCount: number;
  counts: LibraryCounts;
  filter: QuickFilter;
  onFilterChange(f: QuickFilter): void;
  query: string;
  onQueryChange(q: string): void;
  view: LibraryView;
  onViewChange(v: LibraryView): void;
}

const QUICK: { value: QuickFilter; label: string; count?: keyof LibraryCounts }[] = [
  { value: 'all', label: 'All' },
  { value: 'lent', label: 'Out', count: 'lent' },
  { value: 'notLending', label: 'Not lending', count: 'notLending' },
  { value: 'hidden', label: 'Hidden', count: 'hidden' },
];

/** Collection switcher, search, quick filters and the grid/list toggle above My books. */
export function LibraryToolbar({
  shelves,
  shelfId,
  onShelfChange,
  totalCount,
  counts,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  view,
  onViewChange,
}: LibraryToolbarProps) {
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Collections" className="flex flex-wrap gap-2">
        <Chip
          label="All"
          count={totalCount}
          selected={shelfId === ALL_SHELVES}
          onClick={() => onShelfChange(ALL_SHELVES)}
        />
        {shelves.map((s) => (
          <Chip
            key={s.id}
            label={s.name}
            icon={s.isPublic ? undefined : Lock}
            count={counts.byShelf[s.id] ?? 0}
            selected={shelfId === s.id}
            onClick={() => onShelfChange(s.id)}
            aria-label={`${s.name}${s.isPublic ? '' : ', private'}, ${counts.byShelf[s.id] ?? 0}`}
          />
        ))}
        <Link
          to="/shelves"
          className={chipClass(false, 'border-dashed')}
          aria-label="Manage collections"
        >
          <FolderCog aria-hidden className="size-3.5 text-muted-foreground" />
          Manage
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search your books"
            aria-label="Search your books"
            autoComplete="off"
            className="pl-9 pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <X aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(v) => v && onViewChange(v as LibraryView)}
          aria-label="View"
        >
          <ToggleGroupItem value="grid" aria-label="Grid view" className="px-2">
            <LayoutGrid aria-hidden className="size-4" />
          </ToggleGroupItem>
          <ToggleGroupItem value="list" aria-label="List view" className="px-2">
            <List aria-hidden className="size-4" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Chip
            key={q.value}
            label={q.label}
            count={q.count ? (counts[q.count] as number) : undefined}
            selected={filter === q.value}
            onClick={() => onFilterChange(q.value)}
          />
        ))}
      </div>
    </div>
  );
}
