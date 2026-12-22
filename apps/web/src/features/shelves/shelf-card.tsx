import { cn } from '@lendshelf/core/lib/utils';
import type { Shelf, WithId } from '@lendshelf/core/types/model';
import { ChevronDown, ChevronUp, Globe, LoaderCircle, Lock, Pencil, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/misc';
import { Switch } from '@/components/ui/switch';
import { libraryHref } from '@/features/library/library-params';

export const books = (n: number) => `${n} ${n === 1 ? 'book' : 'books'}`;

/** One collection: name and count (a link to its books), order, sharing, rename and delete. */
export function ShelfCard({
  shelf,
  count,
  first,
  last,
  onlyOne,
  busy,
  onTogglePublic,
  onMove,
  onRename,
  onDelete,
}: {
  shelf: WithId<Shelf>;
  count: number;
  first: boolean;
  last: boolean;
  onlyOne: boolean;
  busy?: 'visibility' | 'order';
  onTogglePublic(isPublic: boolean): void;
  onMove(direction: 'up' | 'down'): void;
  onRename(): void;
  onDelete(): void;
}) {
  const switchId = useId();
  return (
    <li className="overflow-hidden rounded-xl border bg-card shadow-sm shadow-black/5">
      <div className="flex items-center gap-3 p-3 pl-4">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg',
            shelf.isPublic ? 'bg-emerald-500/15' : 'bg-muted'
          )}
        >
          {shelf.isPublic ? (
            <Globe aria-hidden className="size-[18px] text-emerald-700 dark:text-emerald-400" />
          ) : (
            <Lock aria-hidden className="size-[18px] text-muted-foreground" />
          )}
        </span>
        <Link
          to={libraryHref({ shelfId: shelf.id })}
          className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-md outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="truncate text-base font-semibold">{shelf.name}</span>
          <span className="text-xs text-muted-foreground">
            {books(count)} · {shelf.isPublic ? 'Shared' : 'Private'}
          </span>
        </Link>
        {busy === 'order' ? (
          <LoaderCircle aria-label="Saving" className="size-4 animate-spin text-muted-foreground" />
        ) : null}
        <div className="flex">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={`Move ${shelf.name} up`}
            disabled={first || !!busy}
            onClick={() => onMove('up')}
          >
            <ChevronUp aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={`Move ${shelf.name} down`}
            disabled={last || !!busy}
            onClick={() => onMove('down')}
          >
            <ChevronDown aria-hidden />
          </Button>
        </div>
      </div>
      <Separator />
      <div className="flex flex-wrap items-center gap-2 py-2 pl-4 pr-2">
        <div className="flex min-h-10 flex-1 items-center gap-2.5">
          {busy === 'visibility' ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin text-muted-foreground" />
          ) : null}
          <Switch
            id={switchId}
            checked={shelf.isPublic}
            disabled={!!busy}
            onCheckedChange={onTogglePublic}
            aria-label={`Share ${shelf.name} with contacts`}
          />
          <label htmlFor={switchId} className="cursor-pointer text-sm text-muted-foreground">
            Share with contacts
          </label>
        </div>
        <Button variant="ghost" size="sm" onClick={onRename} aria-label={`Rename ${shelf.name}`}>
          <Pencil aria-hidden />
          Rename
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          disabled={onlyOne}
          className="text-destructive hover:text-destructive"
          aria-label={onlyOne ? 'You need at least one collection' : `Delete ${shelf.name}`}
        >
          <Trash2 aria-hidden />
          Delete
        </Button>
      </div>
    </li>
  );
}
