import { TERMS_UPDATED } from '@lendshelf/core/features/terms/terms';
import { useSessionStore } from '@lendshelf/core/stores/session';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';

import { useDocumentTitle } from '@/components/page';
import { Button } from '@/components/ui/button';
import { TermsSections, TermsSummary } from '@/features/terms/terms-text';

/**
 * The terms of use, to read again (Me › Terms of use). Public like the privacy policy: it opens
 * signed out too, outside the app shell, so it has its own simple layout and a way back.
 */
export default function TermsPage() {
  useDocumentTitle('Terms of use');
  const navigate = useNavigate();
  const signedIn = useSessionStore((s) => !!s.user);
  const goBack = () => {
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate(signedIn ? '/me' : '/');
  };

  return (
    <main className="min-h-dvh bg-muted/30">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 md:py-10">
        <header className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={goBack} aria-label="Back" className="-ml-2">
            <ArrowLeft />
          </Button>
          <span className="text-sm font-medium text-muted-foreground">Terms of use</span>
        </header>

        <div className="flex flex-col gap-2 px-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Terms of use</h1>
          <p className="text-sm leading-6 text-muted-foreground">Last updated {TERMS_UPDATED}.</p>
        </div>

        <TermsSummary />
        <div className="rounded-xl border bg-card p-5">
          <TermsSections />
        </div>
      </div>
    </main>
  );
}
