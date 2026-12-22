import {
  CalendarDays,
  CircleAlert,
  Infinity as InfinityIcon,
  Minus,
  Plus,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  clampDueDate,
  defaultDueDate,
  dueSheetChoices,
  NO_DUE_DATE_HINT,
  relativeDueHint,
  sameDay,
  shiftDueDate,
} from '@lendshelf/core/features/loans/due-dates';
import { announce } from '@/lib/a11y';
import { addDays, formatLongDate, startOfDay } from '@lendshelf/core/lib/dates';
import { cn } from '@lendshelf/core/lib/utils';
import type { TimestampLike } from '@lendshelf/core/types/model';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface DueDateDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  /** 'accept' counts chips from today; 'change' extends the current due date. */
  mode: 'accept' | 'change';
  title: string;
  description?: string;
  /** Side effect to call out before confirming, e.g. "Kabir’s request will be declined…" (E5). */
  warning?: string;
  /** Current due date (change mode). */
  currentDue?: TimestampLike | null;
  confirmLabel: string;
  /** Change mode, when "Remove due date" is picked. Defaults to `confirmLabel`. */
  removeLabel?: string;
  /** Resolve to close; throw to keep the dialog open. `null`: no due date (DECISIONS #12a). */
  onConfirm(date: Date | null): Promise<void>;
  /** Extra inputs under the warning, e.g. the pickup-note prompt on accept (E5 step 2). */
  children?: ReactNode;
}

/**
 * Due-date picker without a native date picker: quick chips plus a ±1 day stepper, limited
 * to today … +1 year like the backend, and "No due date" / "Remove due date" (DECISIONS #12a).
 * Remount (via `key`) to reset the selection.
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
  const today = startOfDay(now);
  const atMin = !date || sameDay(date, today) || date < today;
  const atMax = !date || sameDay(date, shiftDueDate(today, 400, now));

  const busyLabel = mode === 'accept' ? 'Lending…' : 'Saving…';

  const confirm = async () => {
    setBusy(true);
    announce(busyLabel);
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
    <DialogContent className="gap-5">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>

      {warning ? (
        <View
          className="flex-row gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3"
          accessibilityRole="alert"
        >
          <Icon as={CircleAlert} size={16} className="mt-0.5 text-amber-700 dark:text-amber-400" />
          <Text className="flex-1 text-sm leading-5">{warning}</Text>
        </View>
      ) : null}

      {children}

      {/* `-my-2 py-2`: same layout, but the row's bounds reach 8 dp above and below the chips, so
          their hitSlop lands inside it (on Android a touch outside the parent never arrives). */}
      <View className="-my-2 flex-row flex-wrap gap-2 py-2">
        {chips.map((c) => {
          const selected = c.date && date ? sameDay(c.date, date) : c.date === date;
          return (
            <Pressable
              key={c.key}
              onPress={() => setDate(c.date)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              // 32 dp chip, 48 dp touch target (F8).
              hitSlop={{ top: 8, bottom: 8 }}
              className={cn(
                'rounded-full border px-3.5 py-1.5',
                selected
                  ? 'border-primary bg-primary active:bg-primary/90 dark:bg-primary'
                  : 'border-border bg-background active:bg-accent dark:bg-input/30'
              )}
            >
              <Text
                className={cn(
                  'text-sm font-medium',
                  selected ? 'text-primary-foreground' : 'text-foreground'
                )}
              >
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {date ? (
        <View className="flex-row items-center gap-3 rounded-lg border border-border bg-muted/40 p-3">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            onPress={() => setDate((d) => d && shiftDueDate(d, -1, now))}
            disabled={atMin || busy}
            accessibilityLabel="One day earlier"
          >
            <Icon as={Minus} size={16} />
          </Button>
          {/* Read out the new date after each ±1 day step (F8). */}
          <View
            className="flex-1 items-center gap-0.5"
            accessible
            accessibilityLabel={`Due ${formatLongDate(date)}, ${WEEKDAYS[date.getDay()]}, ${relativeDueHint(date, now)}`}
            accessibilityLiveRegion="polite"
          >
            <View className="flex-row items-center gap-1.5">
              <Icon as={CalendarDays} size={14} className="text-muted-foreground" />
              <Text className="text-xs text-muted-foreground">
                {WEEKDAYS[date.getDay()]} · {relativeDueHint(date, now)}
              </Text>
            </View>
            <Text className="text-lg font-semibold">{formatLongDate(date)}</Text>
          </View>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            onPress={() => setDate((d) => d && shiftDueDate(d, 1, now))}
            disabled={atMax || busy}
            accessibilityLabel="One day later"
          >
            <Icon as={Plus} size={16} />
          </Button>
        </View>
      ) : (
        <View
          className="min-h-[4.25rem] items-center justify-center gap-0.5 rounded-lg border border-border bg-muted/40 p-3"
          accessible
          accessibilityLabel={`No due date. ${NO_DUE_DATE_HINT}.`}
          accessibilityLiveRegion="polite"
        >
          <View className="flex-row items-center gap-1.5">
            <Icon as={InfinityIcon} size={14} className="text-muted-foreground" />
            <Text className="text-xs text-muted-foreground">{NO_DUE_DATE_HINT}</Text>
          </View>
          <Text className="text-lg font-semibold">No due date</Text>
        </View>
      )}

      <DialogFooter>
        <Button variant="outline" onPress={() => onOpenChange(false)} disabled={busy}>
          <Text>Cancel</Text>
        </Button>
        <Button onPress={confirm} disabled={busy}>
          {busy ? <ActivityIndicator size="small" /> : null}
          <Text>
            {busy
              ? busyLabel
              : !date && mode === 'change'
                ? (removeLabel ?? confirmLabel)
                : confirmLabel}
          </Text>
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
