import { CalendarDays, Infinity as InfinityIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  defaultDueDate,
  DUE_PRESETS,
  matchPreset,
  NO_DUE_DATE_CHIP,
  maxDueDate,
  minDueDate,
  presetDate,
  relativeDueLabel,
} from '@lendshelf/core/features/lend/due-date';
import { Chip } from '@/features/library/components/chip';
import { NO_DUE_DATE_HINT } from '@lendshelf/core/features/loans/due-dates';
import { formatLongDate } from '@lendshelf/core/lib/dates';

import { Calendar } from './calendar';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Quick chips (1w/2w/3w/1m), "No due date" (`null`, DECISIONS #12a) and an inline calendar for
 * any other day.
 */
export function DueDatePicker({
  value,
  onChange,
}: {
  value: Date | null;
  onChange(d: Date | null): void;
}) {
  const now = new Date();
  const preset = matchPreset(value, now);
  const [showCalendar, setShowCalendar] = useState(false);

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {DUE_PRESETS.map((p) => (
          <Chip
            key={p.id}
            label={p.label}
            selected={!showCalendar && preset === p.id}
            onPress={() => {
              setShowCalendar(false);
              onChange(presetDate(p.id, now));
            }}
          />
        ))}
        <Chip
          label={NO_DUE_DATE_CHIP.label}
          icon={InfinityIcon}
          selected={!showCalendar && preset === NO_DUE_DATE_CHIP.id}
          onPress={() => {
            setShowCalendar(false);
            onChange(null);
          }}
        />
        <Chip
          label="Pick a date"
          icon={CalendarDays}
          selected={showCalendar || !preset}
          onPress={() => {
            // The calendar needs a day to start from: coming from "No due date", 3 weeks.
            if (!value) onChange(defaultDueDate(now));
            setShowCalendar((s) => !s);
          }}
        />
      </View>
      {showCalendar && value ? (
        <Calendar
          value={value}
          onChange={onChange}
          min={minDueDate(now)}
          max={maxDueDate(now)}
          today={now}
        />
      ) : null}
      <View className="flex-row items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
        <Icon
          as={value ? CalendarDays : InfinityIcon}
          size={16}
          className="text-muted-foreground"
        />
        {value ? (
          <Text className="text-sm">
            Back by{' '}
            <Text className="text-sm font-semibold">
              {WEEKDAYS[value.getDay()]}, {formatLongDate(value)}
            </Text>
            <Text className="text-sm text-muted-foreground"> · {relativeDueLabel(value, now)}</Text>
          </Text>
        ) : (
          <Text className="text-sm">
            <Text className="text-sm font-semibold">No due date</Text>
            <Text className="text-sm text-muted-foreground">
              {' '}
              · {NO_DUE_DATE_HINT.toLowerCase()}
            </Text>
          </Text>
        )}
      </View>
    </View>
  );
}
