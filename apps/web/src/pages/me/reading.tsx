import { setShareReading } from '@lendshelf/core/features/reading/mutations';
import {
  finishedLabel,
  readingSinceLabel,
  sharesReading,
  splitReadings,
} from '@lendshelf/core/features/reading/reading';
import { focusSearch } from '@lendshelf/core/features/search/search-focus';
import { useMyProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyReadings } from '@lendshelf/core/hooks/use-readings';
import { MAX_READING, type Reading, type WithId } from '@lendshelf/core/types/model';
import { BookOpen, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';

import { Page } from '@/components/page';
import { Section } from '@/components/section';
import { EmptyState, RowSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { BookRow, BookRows } from '@/features/discover/book-row';
import { toastError } from '@/lib/toast';

function ReadingList({
  readings,
  meta,
}: {
  readings: readonly WithId<Reading>[];
  meta: (r: WithId<Reading>) => string;
}) {
  return (
    <BookRows>
      {readings.map((r) => (
        <BookRow
          key={r.id}
          title={r.title}
          authors={r.authors}
          coverUrl={r.coverUrl}
          to={`/book/${r.workId}`}
          meta={meta(r)}
        />
      ))}
    </BookRows>
  );
}

/** Your reading: books you're reading now, the ones you've finished, and who can see them. */
export default function ReadingPage() {
  const uid = useUid();
  const { profile } = useMyProfile();
  const { readings, loading } = useMyReadings();
  const [saving, setSaving] = useState(false);
  const { now, read } = splitReadings(readings);
  const shared = sharesReading(profile);
  const switchId = useId();
  const hintId = useId();

  const toggleShare = async (on: boolean) => {
    setSaving(true);
    try {
      await setShareReading(uid, on);
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page title="Reading" back>
      <div className="flex flex-col gap-10">
        {loading ? (
          <RowSkeletons count={3} />
        ) : !readings.length ? (
          <EmptyState
            icon={BookOpen}
            title="Nothing here yet"
            description="Open any book and choose “I’m reading this”. When you finish it, it moves to your Read list."
            action={
              <Button asChild>
                <Link to="/search" onClick={focusSearch}>
                  <Search aria-hidden />
                  Find a book
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            <Section
              title="Reading now"
              description={
                now.length ? `${now.length} of ${MAX_READING}` : 'Not reading anything right now'
              }
            >
              {now.length ? (
                <ReadingList readings={now} meta={(r) => readingSinceLabel(r)} />
              ) : null}
            </Section>
            {read.length ? (
              <Section
                title="Read"
                description={`${read.length} ${read.length === 1 ? 'book' : 'books'}`}
              >
                <ReadingList readings={read} meta={(r) => finishedLabel(r)} />
              </Section>
            ) : null}
          </>
        )}

        <Card className="flex-row items-center gap-4">
          <div className="flex flex-1 flex-col gap-1">
            <Label htmlFor={switchId} className="text-base font-semibold">
              Show my reading to contacts
            </Label>
            <p id={hintId} className="text-sm text-muted-foreground">
              {shared
                ? 'People who have your number saved see what you’re reading and have read.'
                : 'Only you can see what you’re reading and have read.'}
            </p>
          </div>
          <Switch
            id={switchId}
            checked={shared}
            disabled={saving}
            onCheckedChange={(on) => void toggleShare(on)}
            aria-describedby={hintId}
          />
        </Card>
      </div>
    </Page>
  );
}
