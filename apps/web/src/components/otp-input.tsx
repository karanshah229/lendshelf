import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

import { cn } from '@lendshelf/core/lib/utils';

/** A 6-box code field. Typing or pasting fills the boxes; a full code calls `onComplete`. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled,
  invalid,
  errorId,
  autoFocus,
}: {
  value: string;
  onChange(value: string): void;
  onComplete?(value: string): void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  errorId?: string;
  autoFocus?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // The code step exists only to type this code, so the first box takes focus once on arrival.
  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);
  const set = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    onChange(clean);
    refs.current[Math.min(clean.length, length - 1)]?.focus();
    if (clean.length === length) onComplete?.(clean);
  };
  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[i] && i > 0) {
      e.preventDefault();
      set(value.slice(0, i - 1));
    }
  };
  const onPaste = (e: ClipboardEvent) => {
    e.preventDefault();
    set(e.clipboardData.getData('text'));
  };
  return (
    <div className="flex justify-between gap-2" role="group" aria-label="Sign-in code">
      {Array.from({ length }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={value[i] ?? ''}
          onChange={(e) => {
            const digit = e.target.value.replace(/\D/g, '').slice(-1);
            if (e.target.value.replace(/\D/g, '').length > 1)
              set(value.slice(0, i) + e.target.value);
            else set(value.slice(0, i) + digit);
          }}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          disabled={disabled}
          className={cn(
            'h-12 w-full min-w-0 rounded-md border border-input/60 bg-transparent text-center text-xl font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
            invalid && 'border-destructive'
          )}
        />
      ))}
    </div>
  );
}
