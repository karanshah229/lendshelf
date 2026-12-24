import { formatIsbn, looksLikeIsbn, normaliseIsbn } from '@lendshelf/core/features/add/isbn';
import type { OlSearchResult } from '@lendshelf/core/features/add/open-library';
import { useOlSearch } from '@lendshelf/core/features/add/use-ol-search';
import { cn } from '@lendshelf/core/lib/utils';
import {
  Barcode,
  ChevronRight,
  LoaderCircle,
  PenLine,
  RefreshCw,
  Search,
  SearchX,
  WifiOff,
  X,
} from 'lucide-react';
import { useState } from 'react';

import { BookCover } from '@/components/book-cover';
import { EmptyState, RowSkeletons } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOnline } from '@/lib/use-online';

export interface SearchPanelProps {
  /** workIds I already own a copy of. */
  ownedWorkIds: ReadonlySet<string>;
  /** Key of the result being resolved (work key or ISBN), to show a spinner. */
  resolvingKey: string | null;
  /** Focus the search box (only when this tab is the one showing). */
  autoFocus?: boolean;
  /** The search box's text on first show (something shared from another app). */
  initialQuery?: string;
  onPickWork(result: OlSearchResult): void;
  onPickIsbn(isbn: string): void;
  onManual(prefill: { title?: string; isbn?: string }): void;
}

const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Title/author search against Open Library; a typed ISBN offers "Look up this ISBN". */
export function SearchPanel({
  ownedWorkIds,
  resolvingKey,
  autoFocus,
  initialQuery,
  onPickWork,
  onPickIsbn,
  onManual,
}: SearchPanelProps) {
  const [text, setText] = useState(initialQuery ?? '');
  const search = useOlSearch(text);
  const typedIsbn = looksLikeIsbn(text) ? normaliseIsbn(text) : null;
  const busy = resolvingKey !== null;
  const online = useOnline();

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          if (typedIsbn && !busy && online) onPickIsbn(typedIsbn);
        }}
      >
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Title, author or ISBN"
          aria-label="Search for a book"
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="search"
          className="h-11 pl-9 pr-10 text-base [&::-webkit-search-cancel-button]:hidden"
        />
        {text ? (
          <button
            type="button"
            onClick={() => setText('')}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </form>

      {typedIsbn ? (
        <button
          type="button"
          onClick={() => onPickIsbn(typedIsbn)}
          disabled={busy || !online}
          className="flex items-center gap-3 rounded-lg border bg-card p-3 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60"
        >
          <span className="flex size-10 items-center justify-center rounded-md bg-muted">
            <Barcode aria-hidden className="size-5" />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="font-medium">Look up this ISBN</span>
            <span className="text-sm text-muted-foreground">
              {online ? formatIsbn(typedIsbn) : `${formatIsbn(typedIsbn)} · needs a connection`}
            </span>
          </span>
          {resolvingKey === typedIsbn ? (
            <LoaderCircle aria-label="Looking up" className="size-5 animate-spin" />
          ) : (
            <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
          )}
        </button>
      ) : null}

      {search.query.length < 2 ? (
        <SearchHint onManual={() => onManual({})} />
      ) : !online && !search.results.length ? (
        <EmptyState
          icon={WifiOff}
          title="You’re offline"
          description="Searching the catalogue needs a connection. You can add the book yourself."
          action={
            <Button variant="outline" onClick={() => onManual({ title: search.query })}>
              <PenLine aria-hidden />
              Add “{truncate(search.query, 24)}” yourself
            </Button>
          }
        />
      ) : search.error ? (
        <EmptyState
          icon={RefreshCw}
          title="Search didn’t work"
          description={search.error}
          action={
            <Button variant="outline" onClick={search.retry}>
              Try again
            </Button>
          }
        />
      ) : search.loading && !search.results.length ? (
        <RowSkeletons count={5} />
      ) : !search.results.length ? (
        <EmptyState
          icon={SearchX}
          title="No matches"
          description="Try the author’s name, fewer words, or add the book yourself."
          action={
            <Button variant="outline" onClick={() => onManual({ title: search.query })}>
              <PenLine aria-hidden />
              Add “{truncate(search.query, 24)}” yourself
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {/* Old results stay, dimmed and inert, while new ones load. */}
          <ul
            aria-busy={search.loading}
            inert={search.loading || undefined}
            className={cn('-mx-2 flex flex-col gap-0.5', search.loading && 'opacity-60')}
          >
            {search.results.map((r) => (
              <li key={r.workKey}>
                <ResultRow
                  result={r}
                  owned={ownedWorkIds.has(`ol_${r.workKey}`)}
                  resolving={resolvingKey === r.workKey}
                  disabled={busy}
                  onClick={() => onPickWork(r)}
                />
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onManual({ title: search.query })}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <PenLine aria-hidden className="size-4" />
            Not here? Add it yourself
          </button>
        </div>
      )}
    </div>
  );
}

/** One catalogue result (also used by the manual panel's "Is it one of these?"). */
export function ResultRow({
  result,
  owned,
  resolving,
  disabled,
  onClick,
}: {
  result: OlSearchResult;
  owned: boolean;
  resolving: boolean;
  disabled: boolean;
  onClick(): void;
}) {
  const meta = [
    result.firstPublishYear ? String(result.firstPublishYear) : null,
    result.editionCount > 1 ? `${result.editionCount} editions` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default"
    >
      <BookCover uri={result.coverUrl} title={result.title} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 font-semibold leading-5">{result.title}</span>
        {result.authors.length ? (
          <span className="truncate text-sm text-muted-foreground">
            <span className="sr-only">by </span>
            {result.authors.join(', ')}
          </span>
        ) : null}
        <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {meta ? <span className="text-xs text-muted-foreground">{meta}</span> : null}
          {owned ? <Badge variant="secondary">In your books</Badge> : null}
        </span>
      </span>
      {resolving ? (
        <LoaderCircle aria-label="Loading" className="size-5 shrink-0 animate-spin" />
      ) : (
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      )}
    </button>
  );
}

function SearchHint({ onManual }: { onManual(): void }) {
  return (
    <div className="flex flex-col items-center gap-4 px-8 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-muted">
        <Search aria-hidden className="size-6 text-muted-foreground" />
      </span>
      <div className="flex flex-col items-center gap-1.5">
        <p className="text-lg font-semibold">Find a book</p>
        <p className="max-w-sm text-sm leading-5 text-muted-foreground">
          Search millions of books by title or author. Different editions and translations are the
          same book here.
        </p>
      </div>
      <Button variant="ghost" size="sm" onClick={onManual}>
        <PenLine aria-hidden />
        Or type in the details yourself
      </Button>
    </div>
  );
}
