import { formatPhone, normalisePhone, type CountryCode } from '@lendshelf/core/lib/phone';
import { platform } from '@lendshelf/core/platform';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { Plus, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';

import { PhoneInput } from '@/components/phone-input';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * Web has no address book: the people you know are added here by name and number, and Sync
 * sends these numbers. Renders inside the contacts step's own form, so Enter in a field adds
 * the contact instead of submitting the step.
 */
export function ManualContacts() {
  const contacts = useContactsStore((s) => s.manualContacts);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [country, setCountry] = useState<CountryCode>(() => platform().contacts.deviceRegion());
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    if (!number.trim()) return;
    const phone = normalisePhone(number, country);
    if (!phone) {
      setError('Enter a valid phone number.');
      return;
    }
    useContactsStore
      .getState()
      .addManualContacts([{ name: name.trim() || formatPhone(phone), phone }]);
    setName('');
    setNumber('');
    setError(null);
  };

  const addOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    add();
  };

  return (
    <section aria-labelledby="your-contacts" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="your-contacts" className="text-base font-semibold">
          Your contacts
        </h2>
        <p className="text-sm text-muted-foreground">
          The web version can’t read an address book, so add the people you know here.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="contact-name">Name</Label>
        <Input
          id="contact-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={addOnEnter}
          placeholder="e.g. Ravi"
          autoCapitalize="words"
          autoComplete="off"
        />
        <Label htmlFor="contact-phone" className="mt-1">
          Phone number
        </Label>
        <PhoneInput
          id="contact-phone"
          country={country}
          onCountryChange={(c) => {
            setCountry(c);
            setError(null);
          }}
          value={number}
          onChange={(e) => {
            setNumber(e.target.value);
            setError(null);
          }}
          onKeyDown={addOnEnter}
          autoComplete="off"
          invalid={!!error}
          errorId="contact-phone-error"
        />
        <FieldError id="contact-phone-error">{error}</FieldError>
        <Button variant="secondary" onClick={add} disabled={!number.trim()}>
          <Plus aria-hidden />
          Add contact
        </Button>
      </div>

      {contacts.length ? (
        <ul className="flex flex-col divide-y rounded-xl border" aria-label="Contacts you added">
          {contacts.map((c) => (
            <li key={c.phone} className="flex items-center gap-3 py-1 pl-4 pr-1">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{c.name}</span>
                <span className="text-xs text-muted-foreground">{formatPhone(c.phone)}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${c.name}`}
                onClick={() => useContactsStore.getState().removeManualContact(c.phone)}
              >
                <X className="text-muted-foreground" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-center text-sm text-muted-foreground">No contacts added yet.</p>
      )}
    </section>
  );
}
