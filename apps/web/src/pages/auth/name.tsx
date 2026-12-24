import { signOut } from '@lendshelf/core/firebase';
import { api } from '@lendshelf/core/lib/api';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { LIMITS } from '@lendshelf/core/types/model';
import { LogOut, UserRound } from 'lucide-react';
import { useState } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { OfflineHint, offlineDescription } from '@/components/offline';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/misc';
import { useOnline } from '@/lib/use-online';

export default function NamePage() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const trimmed = name.trim().replace(/\s+/g, ' ');

  const submit = async () => {
    if (saving || !online) return;
    if (!trimmed) {
      setError('Enter your name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.completeProfile({ name: trimmed });
      // The profile listener moves the gate on to the next step.
    } catch (e) {
      setError(errorMessage(e, 'Couldn’t save your name. Please try again.'));
      setSaving(false);
    }
  };

  return (
    <AuthShell
      icon={UserRound}
      title="What’s your name?"
      description="Friends see it on your shelf and in requests."
      step={{ current: 4, total: 5 }}
      onSubmit={submit}
      footer={
        <>
          <OfflineHint id="name-offline">Saving your name needs a connection.</OfflineHint>
          <Button
            type="submit"
            size="lg"
            disabled={saving || !trimmed || !online}
            aria-describedby={offlineDescription(online, 'name-offline')}
          >
            {saving ? <Spinner /> : null}
            {saving ? 'Saving…' : 'Continue'}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void signOut()} disabled={saving}>
            <LogOut />
            Sign out
          </Button>
        </>
      }
    >
      <Label htmlFor="name">Your name</Label>
      <Input
        id="name"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        placeholder="e.g. Asha Rao"
        autoFocus
        autoCapitalize="words"
        autoComplete="name"
        maxLength={LIMITS.profileName}
        disabled={saving}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? 'name-error' : undefined}
      />
      <FieldError id="name-error">{error}</FieldError>
    </AuthShell>
  );
}
