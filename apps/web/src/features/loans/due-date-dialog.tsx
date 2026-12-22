import {
  clampDueDate,
  defaultDueDate,
  dueSheetChoices,
  NO_DUE_DATE_HINT,
  relativeDueHint,
  sameDay,
} from '@lendshelf/core/features/loans/due-dates';
import { addDays, formatLongDate } from '@lendshelf/core/lib/dates';
import type { TimestampLike } from '@lendshelf/core/types/model';
import { CalendarDays, CircleAlert, Infinity as InfinityIcon } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DateField } from '@/features/lend/date-field';
import { Chip } from '@/features/lend/due-date-picker';

import { ButtonSpinner } from './whatsapp-button';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface DueDateDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  /** 'accept' counts chips from today; 'change' extends the current due date. */
  mode: 'accept' | 'change';
  title: string;
  description?: string;
  /** A side effect to call out before confirming, e.g. "Kabir’s request will be declined…". */
  warning?: string;
  /** The loan's current due date (change mode). */
  currentDue?: TimestampLike | null;
  confirmLabel: string;
  /** Change mode, when "Remove due date" is picked. Defaults to `confirmLabel`. */
  removeLabel?: string;
  /** Resolve to close; throw to keep the dialog open. `null`: no due date. */
  onConfirm(date: Date | null): Promise<void>;
  /** Extra inputs under the warning, e.g. the pickup-note prompt when accepting. */
  children?: ReactNode;
}

/**
 * Accept a request or change a due date: quick chips, a date box for any day up to a year
 * ahead, and "No due date" / "Remove due date". Remount (via `key`) to reset it.
 */
export function DueDateDialog(props: DueDateDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open ? <DueDateBody {...props} /> : null}
    </Dialog>
  );
}

function DueDateBody({
  onOpenChange,
  mode,
  title,
  description,
  warning,
  currentDue,
  confirmLabel,
  removeLabel,
  onConfirm,
  children,
}: DueDateDialogProps) {
  const now = useMemo(() => new Date(), []);
  const chips = useMemo(
    () => dueSheetChoices(mode, currentDue ?? null, now),
    [mode, currentDue, now]
  );
  // Accept, or setting a date on a loan without one: 3 weeks. Changing a date: the first chip.
  const [date, setDate] = useState<Date | null>(() =>
    mode === 'accept' || !currentDue
      ? defaultDueDate(now)
      : (chips[0]?.date ?? clampDueDate(currentDue.toDate() ?? addDays(now, 7), now))
  );
  const [busy, setBusy] = useState(false);
  const busyLabel = mode === 'accept' ? 'Lending…' : 'Saving…';

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(date);
      onOpenChange(false);
    } catch {
      // The caller already showed an error toast; keep the dialog open.
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogContent
      className="gap-5"
      onInteractOutside={(e) => busy && e.preventDefault()}
      onEscapeKeyDown={(e) => busy && e.preventDefault()}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>

      {warning ? (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
        >
          <CircleAlert
            className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden
          />
          <p>{warning}</p>
        </div>
      ) : null}

      {children}

      <div role="group" aria-label="Due date" className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <Chip
            key={c.key}
            label={c.label}
            disabled={busy}
            selected={c.date && date ? sameDay(c.date, date) : c.date === date}
            onClick={() => setDate(c.date)}
          />
        ))}
      </div>

      {date ? (
        <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3">
          <p aria-live="polite" className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5" aria-hidden />
              {WEEKDAYS[date.getDay()]} · {relativeDueHint(date, now)}
            </span>
            <span className="text-lg font-semibold">{formatLongDate(date)}</span>
          </p>
          <DateField
            label="Or pick a day"
            value={date}
            onChange={setDate}
            now={now}
            disabled={busy}
          />
        </div>
      ) : (
        <p
          aria-live="polite"
          className="flex flex-col items-center gap-0.5 rounded-lg border bg-muted/40 p-3"
        >
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <InfinityIcon className="size-3.5" aria-hidden />
            {NO_DUE_DATE_HINT}
          </span>
          <span className="text-lg font-semibold">No due date</span>
        </p>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={() => void confirm()} disabled={busy}>
          {busy ? <ButtonSpinner /> : null}
          {busy
            ? busyLabel
            : !date && mode === 'change'
              ? (removeLabel ?? confirmLabel)
              : confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
