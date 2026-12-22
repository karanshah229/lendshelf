import { useItem } from '@lendshelf/core/hooks/use-items';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { BookX } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { Page } from '@/components/page';
import { EmptyState, PageLoading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { AlreadyLent } from '@/features/lend/already-lent';
import { LendForm, type Lent } from '@/features/lend/lend-form';
import { LentSuccess } from '@/features/lend/lent-success';

/** Lend a copy: who's borrowing it and when it should come back, then the success state. */
export default function LendPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const uid = useUid();
  const { item, loading } = useItem(itemId);
  const [done, setDone] = useState<Lent | null>(null);
  const navigate = useNavigate();
  const close = () => {
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate('/my-books', { replace: true });
  };

  let body;
  if (done) {
    body = <LentSuccess {...done} onDone={close} />;
  } else if (loading) {
    body = <PageLoading />;
  } else if (!item || item.ownerId !== uid) {
    body = (
      <EmptyState
        icon={BookX}
        title="Can’t lend this book"
        description="Only the book’s owner can lend it."
        action={
          <Button variant="outline" onClick={close}>
            Close
          </Button>
        }
      />
    );
  } else if (item.loanState === 'lent') {
    body = <AlreadyLent item={item} onClose={close} />;
  } else {
    body = <LendForm item={item} onLent={setDone} />;
  }

  return (
    <Page title={done ? 'Lent' : 'Lend'} back width="narrow">
      {body}
    </Page>
  );
}
