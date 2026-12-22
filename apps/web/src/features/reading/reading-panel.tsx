/**
 * Book page reading controls: "I'm reading this", then "Finished it" (opens the review page)
 * or "Stop reading"; a finished book offers "Read it again". Also says which contacts are
 * reading the book now.
 */
import {
  finishReading,
  removeReading,
  startReading,
  stopReading,
} from '@lendshelf/core/features/reading/mutations';
import {
  canStartReading,
  finishedLabel,
  readBeforeLabel,
  readersOf,
  readingSinceLabel,
  splitReadings,
  TOO_MANY_READING,
} from '@lendshelf/core/features/reading/reading';
import { joinNames, shortNames } from '@lendshelf/core/features/shared/people';
import { useCircleReadings, useMyReadings } from '@lendshelf/core/hooks/use-readings';
import type { Work } from '@lendshelf/core/types/model';
import { BookCheck, BookOpen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast, toastError } from '@/lib/toast';

type Busy = 'start' | 'finish' | 'stop' | 'remove' | null;

export function ReadingPanel({
  uid,
  workId,
  work,
  nameOf,
}: {
  uid: string;
  workId: string;
  work: Pick<Work, 'title' | 'authors' | 'coverUrl'>;
  nameOf: (uid: string) => string;
}) {
  const navigate = useNavigate();
  const { readings, loading } = useMyReadings();
  const circle = useCircleReadings();
  const [busy, setBusy] = useState<Busy>(null);

  const mine = readings.find((r) => r.workId === workId) ?? null;
  const readingNow = splitReadings(readings).now.length;
  const readers = useMemo(
    () => readersOf(circle.readings, workId, uid),
    [circle.readings, workId, uid]
  );
  const readersLine = readers.length
    ? `${joinNames(shortNames(readers.map(nameOf)))} ${readers.length === 1 ? 'is' : 'are'} reading this`
    : null;

  const run = async (kind: Busy, action: () => Promise<void>, done?: string) => {
    setBusy(kind);
    try {
      await action();
      if (done) toast.success(done);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const start = () => {
    if (!canStartReading(mine, readingNow).ok) {
      toast.error(TOO_MANY_READING);
      return;
    }
    void run('start', () => startReading(uid, workId, work, mine), 'Added to Reading now');
  };

  const finish = () =>
    void run('finish', async () => {
      await finishReading(uid, workId);
      toast.success('Added to your Read list');
      void navigate(`/review/${workId}`);
    });

  if (loading) return null;

  const others = readersLine ? (
    <p className="text-sm text-muted-foreground">{readersLine}</p>
  ) : null;

  if (mine?.status === 'reading') {
    return (
      <div className="flex flex-col gap-2">
        <Card className="gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary/10">
              <BookOpen className="size-[18px] text-primary" aria-hidden />
            </span>
            <div className="flex flex-1 flex-col">
              <span className="font-semibold">You’re reading this</span>
              <span className="text-sm text-muted-foreground">
                {readingSinceLabel(mine)}
                {mine.finishedAt ? ` · ${readBeforeLabel(mine)}` : ''}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={finish} disabled={!!busy}>
              <BookCheck aria-hidden />
              Finished it
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={!!busy}
              onClick={() =>
                void run(
                  'stop',
                  () => stopReading(uid, mine),
                  mine.finishedAt ? 'Back in your Read list' : 'Removed from Reading now'
                )
              }
            >
              Stop reading
            </Button>
          </div>
        </Card>
        {others}
      </div>
    );
  }

  if (mine?.status === 'finished') {
    return (
      <div className="flex flex-col gap-2">
        <Card className="gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-muted">
              <BookCheck className="size-[18px] text-muted-foreground" aria-hidden />
            </span>
            <div className="flex flex-1 flex-col">
              <span className="font-semibold">You’ve read this</span>
              <span className="text-sm text-muted-foreground">{finishedLabel(mine)}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={start} disabled={!!busy}>
              <BookOpen aria-hidden />
              Read it again
            </Button>
            <Button
              variant="ghost"
              className="flex-1"
              disabled={!!busy}
              onClick={() =>
                void run('remove', () => removeReading(uid, workId), 'Removed from your Read list')
              }
            >
              Remove from Read
            </Button>
          </div>
        </Card>
        {others}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" onClick={start} disabled={!!busy}>
        <BookOpen aria-hidden />
        I’m reading this
      </Button>
      {others}
    </div>
  );
}
