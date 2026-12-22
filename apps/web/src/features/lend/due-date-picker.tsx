import {
  DUE_PRESETS,
  matchPreset,
  NO_DUE_DATE_CHIP,
  presetDate,
  relativeDueLabel,
} from '@lendshelf/core/features/lend/due-date';
import { NO_DUE_DATE_HINT } from '@lendshelf/core/features/loans/due-dates';
import { formatLongDate } from '@lendshelf/core/lib/dates';
import { cn } from '@lendshelf/core/lib/utils';
import { CalendarDays, Infinity as InfinityIcon } from 'lucide-react';
import { useMemo, useState } from 'react';

import { DateField } from './date-field';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** A pill that toggles on; `aria-pressed` tells which one is chosen. */
export function Chip({
  label,
  selected,
  onClick,
  icon: Icon,
  disabled,
}: {
  label: string;
  selected: boolean;
  onClick(): void;
  icon?: typeof CalendarDays;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-input/60 bg-background hover:bg-accent'
      )}
    >
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {label}
    </button>
  );
}

/**
 * Lend's due date: quick chips (1 week … 1 month), "No due date" (`null`) and "Pick a date",
 * which shows a date box for any other day up to a year ahead.
 */
export function DueDatePicker({
  value,
  onChange,
  disabled,
}: {
  value: Date | null;
  onChange(d: Date | null): void;
  disabled?: boolean;
}) {
  const now = useMemo(() => new Date(), []);
  const preset = matchPreset(value, now);
  const [picking, setPicking] = useState(false);
  const showField = picking || !preset;

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Due date" className="flex flex-wrap gap-2">
        {DUE_PRESETS.map((p) => (
          <Chip
            key={p.id}
            label={p.label}
            disabled={disabled}
            selected={!showField && preset === p.id}
            onClick={() => {
              setPicking(false);
              onChange(presetDate(p.id, now));
            }}
          />
        ))}
        <Chip
          label={NO_DUE_DATE_CHIP.label}
          icon={InfinityIcon}
          disabled={disabled}
          selected={!showField && preset === NO_DUE_DATE_CHIP.id}
          onClick={() => {
            setPicking(false);
            onChange(null);
          }}
        />
        <Chip
          label="Pick a date"
          icon={CalendarDays}
          disabled={disabled}
          selected={showField}
          onClick={() => {
            // The box needs a day to start from: coming from "No due date", 3 weeks.
            if (!value) onChange(presetDate('3w', now));
            setPicking(true);
          }}
        />
      </div>
      {showField ? (
        <DateField
          label="Due back on"
          value={value}
          onChange={onChange}
          now={now}
          disabled={disabled}
        />
      ) : null}
      <p
        aria-live="polite"
        className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm"
      >
        {value ? (
          <>
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>
              Back by{' '}
              <span className="font-semibold">
                {WEEKDAYS[value.getDay()]}, {formatLongDate(value)}
              </span>
              <span className="text-muted-foreground"> · {relativeDueLabel(value, now)}</span>
            </span>
          </>
        ) : (
          <>
            <InfinityIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>
              <span className="font-semibold">No due date</span>
              <span className="text-muted-foreground"> · {NO_DUE_DATE_HINT.toLowerCase()}</span>
            </span>
          </>
        )}
      </p>
    </div>
  );
}
