import type { AddCandidate } from '@lendshelf/core/features/add/types';
import { useWork } from '@lendshelf/core/hooks/use-work';
import type { Work, WithId } from '@lendshelf/core/types/model';
import { BookX } from 'lucide-react';
import { useMemo } from 'react';

import { EmptyState, PageLoading } from '@/components/states';
import { Button } from '@/components/ui/button';

import { ConfirmStep, type SavedResult } from './confirm-step';

function candidateFromWork(work: WithId<Work>): AddCandidate {
  return {
    key: work.id,
    workId: work.id,
    title: work.title,
    authors: work.authors,
    coverUrl: work.coverUrl,
    isCustom: work.isCustom,
    isbn: null,
    language: null,
  };
}

/** "I own this" from a Book page (`/add?workId=…`): confirm a copy of a known Book. */
export function WorkStep({
  uid,
  workId,
  ownedWorkIds,
  preferredShelfId,
  onSaved,
  onOtherWay,
}: {
  uid: string;
  workId: string;
  ownedWorkIds: ReadonlySet<string>;
  preferredShelfId: string | null;
  onSaved(r: SavedResult): void;
  onOtherWay(): void;
}) {
  const { work, loading, error } = useWork(workId);
  const candidates = useMemo(() => (work ? [candidateFromWork(work)] : []), [work]);

  if (loading) return <PageLoading />;
  // Hand-entered books belong to whoever typed them in; others add their own.
  if (!work || error || (work.isCustom && work.createdBy !== uid)) {
    return (
      <EmptyState
        icon={BookX}
        title="Can’t add this book from here"
        description="Search for it, scan its barcode, or type in the details to add your copy."
        action={<Button onClick={onOtherWay}>Add it another way</Button>}
      />
    );
  }
  return (
    <ConfirmStep
      candidates={candidates}
      ownedWorkIds={ownedWorkIds}
      preferredShelfId={preferredShelfId}
      onSaved={onSaved}
    />
  );
}
