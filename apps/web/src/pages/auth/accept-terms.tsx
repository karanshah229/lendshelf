import { acceptCurrentTerms } from '@lendshelf/core/features/terms/actions';
import { TERMS_CONFIRM_LINE, TERMS_UPDATED } from '@lendshelf/core/features/terms/terms';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { ScrollText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { AuthShell } from '@/components/auth-shell';
import { OfflineHint } from '@/components/offline';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { declineTerms } from '@/features/terms/decline';
import { TermsSections, TermsSummary } from '@/features/terms/terms-text';
import { useOnline } from '@/lib/use-online';

/** Sign-in step 3: accept the terms of use (every user, and again when they change). */
export default function AcceptTermsPage() {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();

  const accept = async () => {
    if (saving || !online) return;
    setSaving(true);
    setError(null);
    try {
      await acceptCurrentTerms();
      // The session now counts the terms as accepted, so the gate moves on to the next step.
    } catch (e) {
      setError(errorMessage(e, 'Couldn’t save that. Check your connection and try again.'));
      setSaving(false);
    }
  };

  return (
    <AuthShell
      icon={ScrollText}
      title="Terms of use"
      description={`Last updated ${TERMS_UPDATED}`}
      step={{ current: 3, total: 5 }}
      onSubmit={accept}
      footer={
        <>
          <FieldError id="terms-error">{error}</FieldError>
          <p id="terms-confirm" className="text-sm text-muted-foreground">
            {TERMS_CONFIRM_LINE}
          </p>
          <OfflineHint id="terms-offline">Saving your answer needs a connection.</OfflineHint>
          <Button
            type="submit"
            size="lg"
            disabled={saving || !online}
            aria-describedby={online ? 'terms-confirm' : 'terms-confirm terms-offline'}
          >
            {saving ? <Spinner /> : null}
            {saving ? 'Saving…' : 'I agree'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={declineTerms}
            disabled={saving}
            aria-describedby="terms-decline-note"
          >
            I don’t agree
          </Button>
          <p id="terms-decline-note" className="text-center text-xs text-muted-foreground">
            Choosing “I don’t agree” signs you out.
          </p>
        </>
      }
    >
      <TermsSummary />
      <div
        // Focusable so keyboard users can scroll it (WCAG 2.1.1).
        tabIndex={0}
        role="region"
        aria-label="Full terms of use"
        className="max-h-[45dvh] overflow-y-auto rounded-xl border p-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <TermsSections />
      </div>
      <p className="text-sm text-muted-foreground">
        How we handle your data is explained in the{' '}
        <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
          privacy policy
        </Link>
        .
      </p>
    </AuthShell>
  );
}
