import { signOut } from '@lendshelf/core/firebase';
import { api } from '@lendshelf/core/lib/api';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { LIMITS } from '@lendshelf/core/types/model';
import { LogOut, UserRound } from 'lucide-react';
import { useState } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/misc';

export default function NamePage() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim().replace(/\s+/g, ' ');

  const submit = async () => {
    if (saving) return;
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
      step={{ current: 3, total: 4 }}
      onSubmit={submit}
      footer={
        <>
          <Button type="submit" size="lg" disabled={saving || !trimmed}>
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
