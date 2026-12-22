import { maxDueDate, minDueDate } from '@lendshelf/core/features/lend/due-date';
import { useId, useState } from 'react';

import { FieldError } from '@/components/states';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { dateInputValue, parseDueInput } from './due-date-input';

/**
 * A native date box limited to today … +1 year. Calls `onChange` with each valid day and shows
 * why a typed day can't be used. Keeps the typed text while it is being edited.
 */
export function DateField({
  label,
  value,
  onChange,
  now,
  disabled,
}: {
  label: string;
  value: Date | null;
  onChange(date: Date): void;
  now: Date;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const [text, setText] = useState(value ? dateInputValue(value) : '');
  const [error, setError] = useState<string | null>(null);

  // A chip picked elsewhere replaces what is in the box (adjusted while rendering, not in an
  // effect, so there is no flash of the old day).
  const valueKey = value ? dateInputValue(value) : '';
  const [shownKey, setShownKey] = useState(valueKey);
  if (shownKey !== valueKey) {
    setShownKey(valueKey);
    setText(valueKey);
    setError(null);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        value={text}
        min={dateInputValue(minDueDate(now))}
        max={dateInputValue(maxDueDate(now))}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full sm:w-56"
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          if (!raw) return setError(null);
          const parsed = parseDueInput(raw, now);
          if (parsed.error !== undefined) return setError(parsed.error);
          setError(null);
          onChange(parsed.date);
        }}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
