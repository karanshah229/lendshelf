/**
 * A contact's reading on their person page: what they're reading now and what they've read.
 * Shows nothing when they read nothing or keep their reading to themselves.
 */
import {
  finishedLabel,
  readingSinceLabel,
  splitReadings,
} from '@lendshelf/core/features/reading/reading';
import { useReadingsOf } from '@lendshelf/core/hooks/use-readings';
import { useState } from 'react';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { BookRow, BookRows } from '@/features/discover/book-row';

export const READ_PREVIEW = 3;

export function PersonReading({ uid }: { uid: string }) {
  const { readings, loading, hidden } = useReadingsOf(uid);
  const [showAll, setShowAll] = useState(false);
  if (loading || hidden || !readings.length) return null;
  const { now, read } = splitReadings(readings);
  const shownRead = showAll ? read : read.slice(0, READ_PREVIEW);

  return (
    <div className="flex flex-col gap-8">
      {now.length ? (
        <Section title="Reading now">
          <BookRows>
            {now.map((r) => (
              <BookRow
                key={r.id}
                title={r.title}
                authors={r.authors}
                coverUrl={r.coverUrl}
                to={`/book/${r.workId}`}
                meta={readingSinceLabel(r)}
              />
            ))}
          </BookRows>
        </Section>
      ) : null}
      {read.length ? (
        <Section
          title="Read"
          description={`${read.length} ${read.length === 1 ? 'book' : 'books'}`}
        >
          <BookRows>
            {shownRead.map((r) => (
              <BookRow
                key={r.id}
                title={r.title}
                authors={r.authors}
                coverUrl={r.coverUrl}
                to={`/book/${r.workId}`}
                meta={finishedLabel(r)}
              />
            ))}
          </BookRows>
          {read.length > READ_PREVIEW ? (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              aria-expanded={showAll}
              onClick={() => setShowAll((s) => !s)}
            >
              {showAll ? 'Show less' : `Show all ${read.length}`}
            </Button>
          ) : null}
        </Section>
      ) : null}
    </div>
  );
}
