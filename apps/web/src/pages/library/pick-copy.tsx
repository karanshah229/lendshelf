import { pickableCopies } from '@lendshelf/core/features/lend/pick-copy';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import type { Item } from '@lendshelf/core/types/model';
import { BookPlus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { ListRow } from '@/components/list-row';
import { Page } from '@/components/page';
import { EmptyState, ErrorState, RowSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const SHELF_WORDS: Record<Item['visibility'], string> = {
  lendable: 'On your shelf',
  visible: 'Not lending',
  hidden: 'Hidden',
};

/** Loans › "Lend a book": pick one of my copies on the shelf, then the Lend page (E7). */
export default function PickCopyPage() {
  const { items, loading, error, retry } = useMyItems();
  const [q, setQ] = useState('');
  const copies = useMemo(() => pickableCopies(items, q), [items, q]);

  return (
    <Page title="Lend a book" description="Which book?" back="/loans" width="narrow">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search your books"
          aria-label="Search your books"
          autoComplete="off"
          autoFocus
          className="pl-9"
        />
      </div>
      {loading ? (
        <RowSkeletons count={5} />
      ) : error ? (
        <ErrorState
          message="Couldn’t load your books"
          action={
            <Button variant="outline" onClick={retry}>
              Try again
            </Button>
          }
        />
      ) : copies.length ? (
        <ul className="-mx-2 flex flex-col">
          {copies.map((item) => (
            <li key={item.id}>
              <ListRow
                to={`/lend/${encodeURIComponent(item.id)}`}
                leading={<BookCover uri={item.coverUrl} title={item.title} size="sm" />}
                title={item.title}
                subtitle={item.authors.join(', ') || undefined}
                meta={SHELF_WORDS[item.visibility]}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={BookPlus}
          title={q.trim() ? 'No matching books' : 'Nothing to lend'}
          description={
            q.trim()
              ? 'Only books on your shelf right now can be lent.'
              : 'Add a book first. Books that are already out don’t show here.'
          }
          action={
            q.trim() ? null : (
              <Button asChild>
                <Link to="/add">Add books</Link>
              </Button>
            )
          }
        />
      )}
    </Page>
  );
}
