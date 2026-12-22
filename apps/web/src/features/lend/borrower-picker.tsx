import { buildBorrowerOptions, type Borrower } from '@lendshelf/core/features/lend/borrowers';
import { useDeviceContacts } from '@lendshelf/core/features/lend/use-device-contacts';
import { initials } from '@lendshelf/core/features/shared/people';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { platform } from '@lendshelf/core/platform';
import { Check, Search, UserPlus, X } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';

import { FieldError } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { checkManualBorrower, splitSearch, type ManualErrors } from './manual-borrower';

const MAX_CONTACT_ROWS = 40;

/**
 * Pick who borrows the book: people on LendShelf I have saved, my saved numbers (on the web,
 * the list kept in Contacts), or someone typed in by name and, optionally, number.
 */
export function BorrowerPicker({
  value,
  onChange,
}: {
  value: Borrower | null;
  onChange(b: Borrower | null): void;
}) {
  const { links } = useLinks();
  const device = useDeviceContacts();
  const [query, setQuery] = useState('');
  const [typing, setTyping] = useState(false);
  const hasAddressBook = platform().contacts.hasAddressBook;

  const options = useMemo(
    () => buildBorrowerOptions(links, device.contacts, query),
    [links, device.contacts, query]
  );

  if (value) return <SelectedBorrower borrower={value} onClear={() => onChange(null)} />;
  if (typing)
    return (
      <ManualBorrower
        initial={query}
        onCancel={() => setTyping(false)}
        onDone={(b) => {
          setTyping(false);
          onChange(b);
        }}
      />
    );

  const shownContacts = options.contacts.slice(0, MAX_CONTACT_ROWS);
  const hiddenContacts = options.contacts.length - shownContacts.length;
  const nothing = !options.onApp.length && !options.contacts.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or number"
          aria-label="Search people"
          autoComplete="off"
          className="pl-9"
        />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <PersonRow
          icon
          title={query.trim() ? `Someone else: “${query.trim()}”` : 'Someone else'}
          subtitle="Type a name and, if you like, their number"
          onClick={() => setTyping(true)}
        />

        {options.onApp.length ? (
          <PeopleGroup title="On LendShelf">
            {options.onApp.map((b) => (
              <PersonRow
                key={b.uid ?? b.phone ?? b.name}
                name={b.name}
                title={b.name}
                subtitle={b.phone ? formatPhone(b.phone) : undefined}
                badge="On LendShelf"
                onClick={() => onChange(b)}
              />
            ))}
          </PeopleGroup>
        ) : null}

        {shownContacts.length ? (
          <PeopleGroup title={hasAddressBook ? 'Your contacts' : 'Saved numbers'}>
            {shownContacts.map((b) => (
              <PersonRow
                key={b.phone ?? b.name}
                name={b.name}
                title={b.name}
                subtitle={b.phone ? formatPhone(b.phone) : undefined}
                onClick={() => onChange(b)}
              />
            ))}
          </PeopleGroup>
        ) : null}
        {hiddenContacts > 0 ? (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            {hiddenContacts} more. Keep typing to narrow it down.
          </p>
        ) : null}

        {nothing && query.trim() ? (
          <p role="status" className="border-t px-4 py-3 text-xs text-muted-foreground">
            Nobody matches. Use “Someone else” to type their details.
          </p>
        ) : null}

        {!hasAddressBook && device.status === 'ready' && !device.contacts.length ? (
          <p className="border-t px-4 py-3 text-xs text-muted-foreground">
            Numbers you save in{' '}
            <Link to="/contacts" className="font-medium text-foreground underline">
              Contacts
            </Link>{' '}
            show up here.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function PeopleGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="border-t">
      <h3
        id={id}
        className="bg-muted/40 px-4 pb-1.5 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
      >
        {title}
      </h3>
      <ul>{children}</ul>
    </div>
  );
}

function PersonRow({
  name,
  icon,
  title,
  subtitle,
  badge,
  onClick,
}: {
  name?: string;
  icon?: boolean;
  title: string;
  subtitle?: string;
  badge?: string;
  onClick(): void;
}) {
  const row = (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
      >
        {icon ? <UserPlus className="size-4 text-foreground" /> : initials(name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{title}</span>
        {subtitle ? (
          <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
        ) : null}
      </span>
      {badge ? <Badge variant="secondary">{badge}</Badge> : null}
    </button>
  );
  return icon ? row : <li>{row}</li>;
}

function SelectedBorrower({ borrower, onClear }: { borrower: Borrower; onClear(): void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-primary bg-accent/50 p-3">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
      >
        {initials(borrower.name)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-semibold">{borrower.name}</span>
          <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {borrower.phone ? formatPhone(borrower.phone) : 'No number'}
          {borrower.uid ? ' · On LendShelf' : ''}
        </span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={onClear}
        aria-label={`Change borrower (${borrower.name})`}
      >
        Change
      </Button>
    </div>
  );
}

function ManualBorrower({
  initial,
  onCancel,
  onDone,
}: {
  initial: string;
  onCancel(): void;
  onDone(b: Borrower): void;
}) {
  const start = useMemo(() => splitSearch(initial), [initial]);
  const [name, setName] = useState(start.name);
  const [phone, setPhone] = useState(start.phone);
  const [errors, setErrors] = useState<ManualErrors>({});
  const id = useId();
  const nameId = `${id}-name`;
  const phoneId = `${id}-phone`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = checkManualBorrower(name, phone, platform().contacts.deviceRegion());
    if (res.errors) return setErrors(res.errors);
    onDone(res.borrower);
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      <div className="flex items-center justify-between">
        <h3 id={`${id}-title`} className="text-sm font-semibold">
          Someone else
        </h3>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onCancel}
          aria-label="Back to the list"
          className="-my-1"
        >
          <X aria-hidden />
        </Button>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={nameId}>Name</Label>
        <Input
          id={nameId}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((x) => ({ ...x, name: undefined }));
          }}
          autoFocus={!name}
          autoCapitalize="words"
          autoComplete="off"
          maxLength={70}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
        />
        <FieldError id={`${nameId}-error`}>{errors.name}</FieldError>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={phoneId}>Phone number (optional)</Label>
        <Input
          id={phoneId}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setErrors((x) => ({ ...x, phone: undefined }));
          }}
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? `${phoneId}-error` : `${phoneId}-hint`}
        />
        {errors.phone ? (
          <FieldError id={`${phoneId}-error`}>{errors.phone}</FieldError>
        ) : (
          <p id={`${phoneId}-hint`} className="text-xs text-muted-foreground">
            With a number you can message them on WhatsApp, and if they’re on LendShelf they’ll see
            the loan too.
          </p>
        )}
      </div>
      <Button type="submit">Use this person</Button>
    </form>
  );
}
