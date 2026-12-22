import { COUNTRIES } from '@lendshelf/core/lib/countries';
import { dialCode, type CountryCode } from '@lendshelf/core/lib/phone';
import type { ComponentProps } from 'react';

import { cn } from '@lendshelf/core/lib/utils';

import { Input } from './ui/input';

/** Country code picker and national number, side by side. */
export function PhoneInput({
  id,
  country,
  onCountryChange,
  invalid,
  errorId,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & {
  id: string;
  country: CountryCode;
  onCountryChange(country: CountryCode): void;
  invalid?: boolean;
  /** id of the error text, for aria-describedby. */
  errorId?: string;
}) {
  return (
    <div className={cn('flex gap-2', className)}>
      <select
        aria-label="Country code"
        value={country}
        onChange={(e) => onCountryChange(e.target.value as CountryCode)}
        disabled={props.disabled}
        className="h-10 w-28 shrink-0 rounded-md border border-input/60 bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-background"
      >
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} {dialCode(c.code)}
          </option>
        ))}
      </select>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="98765 43210"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        {...props}
      />
    </div>
  );
}
