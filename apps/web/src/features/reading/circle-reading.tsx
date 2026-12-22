/** Home section: what people in my circle are reading now (hidden when nobody is). */
import { circleReading } from '@lendshelf/core/features/reading/reading';
import { joinNames, shortNames } from '@lendshelf/core/features/shared/people';
import { useCircleReadings } from '@lendshelf/core/hooks/use-readings';
import { useMemo } from 'react';

import { Section } from '@/components/section';
import { BookRow, BookRows } from '@/features/discover/book-row';

export const HOME_MAX_READS = 4;

export function CircleReading({ uid, nameOf }: { uid: string; nameOf: (uid: string) => string }) {
  const { readings } = useCircleReadings();
  const reads = useMemo(() => circleReading(readings, uid, HOME_MAX_READS), [readings, uid]);
  if (!reads.length) return null;
  return (
    <Section title="Your circle is reading">
      <BookRows>
        {reads.map((r) => (
          <BookRow
            key={r.workId}
            title={r.title}
            authors={r.authors}
            coverUrl={r.coverUrl}
            to={`/book/${r.workId}`}
            meta={`${joinNames(shortNames(r.readers.map(nameOf)))} ${r.readers.length === 1 ? 'is' : 'are'} reading it`}
          />
        ))}
      </BookRows>
    </Section>
  );
}
