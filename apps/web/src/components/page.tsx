import { ArrowLeft } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { cn } from '@lendshelf/core/lib/utils';

import { Button } from './ui/button';

/**
 * A page inside the signed-in app: a header with the title (and a back button on pages opened
 * from another page), header actions, then the content in a centred column.
 *
 *   <Page title="Loan" back actions={<Button>…</Button>}>…</Page>
 */
export function Page({
  title,
  description,
  back,
  actions,
  width = 'default',
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  /** Show a back button: true goes back in history (or to `fallback`), a string goes there. */
  back?: boolean | string;
  actions?: ReactNode;
  /** narrow: forms and single items; default: most pages; wide: grids and tables. */
  width?: 'narrow' | 'default' | 'wide';
  children: ReactNode;
  className?: string;
}) {
  useDocumentTitle(title);
  const navigate = useNavigate();
  const goBack = () => {
    if (typeof back === 'string') void navigate(back);
    else if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate('/');
  };
  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-6 px-4 pb-24 pt-4 md:px-8 md:pb-12 md:pt-8',
        width === 'narrow' && 'max-w-2xl',
        width === 'default' && 'max-w-4xl',
        width === 'wide' && 'max-w-6xl',
        className
      )}
    >
      <header className="flex items-start gap-3">
        {back ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={goBack}
            aria-label="Back"
            className="-ml-2 shrink-0"
          >
            <ArrowLeft />
          </Button>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function useDocumentTitle(title: string | null | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} · LendShelf` : 'LendShelf';
  }, [title]);
}
