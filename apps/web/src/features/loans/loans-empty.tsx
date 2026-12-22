import { loansEmptyCopy } from '@lendshelf/core/features/first-run/first-run';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { goFindABook } from '@lendshelf/core/features/search/search-focus';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { ArrowLeftRight, UserPlus } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';

/**
 * No loans yet: one primary chosen by the user's situation (Find a book when friends are on
 * LendShelf, else Add your books or Lend a book), and Invite friends while the circle is empty.
 */
export function LoansEmpty() {
  const { links, loading: linksLoading } = useLinks();
  const { items, loading: itemsLoading } = useMyItems();
  const invite = useInvite();
  if (linksLoading || itemsLoading) return null;
  const copy = loansEmptyCopy({ hasPeople: links.length > 0, hasBooks: items.length > 0 });
  const { action, label } = copy.primary;
  return (
    <EmptyState
      icon={ArrowLeftRight}
      title={copy.title}
      description={copy.body}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {action === 'findBook' ? (
            <Button onClick={goFindABook}>{label}</Button>
          ) : (
            <Button asChild>
              <Link to={action === 'addBooks' ? '/add' : '/pick-copy'}>{label}</Link>
            </Button>
          )}
          {links.length === 0 ? (
            <Button variant="outline" onClick={() => void invite()}>
              <UserPlus aria-hidden />
              Invite friends
            </Button>
          ) : null}
        </div>
      }
    />
  );
}
