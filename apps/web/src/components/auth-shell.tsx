import { ArrowLeft, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { OfflineBanner } from './offline';
import { useDocumentTitle } from './page';
import { Button } from './ui/button';

/**
 * The sign-in and first-run steps: a centred card with a step bar, an icon, the title and text,
 * the step's fields, then its buttons.
 */
export function AuthShell({
  icon: Icon,
  title,
  description,
  step,
  onBack,
  children,
  footer,
  onSubmit,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  step?: { current: number; total: number };
  onBack?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  /** The step is a form: Enter in a field submits it. */
  onSubmit?: () => void;
}) {
  useDocumentTitle(title);
  return (
    <main className="flex min-h-dvh items-start justify-center bg-muted/30 px-4 py-8 sm:items-center">
      <form
        className="flex w-full max-w-md flex-col gap-6 rounded-2xl border bg-background p-6 shadow-sm sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
        noValidate
      >
        <OfflineBanner className="-mx-6 -mt-6 rounded-t-2xl sm:-mx-8 sm:-mt-8" />
        {step ? (
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-label={`Step ${step.current} of ${step.total}`}
            aria-valuemin={1}
            aria-valuemax={step.total}
            aria-valuenow={step.current}
          >
            {Array.from({ length: step.total }, (_, i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full ${i < step.current ? 'bg-foreground' : 'bg-muted'}`}
              />
            ))}
          </div>
        ) : null}
        <div className="flex items-center gap-3">
          {onBack ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={onBack}
              aria-label="Back"
              className="-ml-2"
            >
              <ArrowLeft />
            </Button>
          ) : null}
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Icon className="size-5" aria-hidden />
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description ? <div className="text-muted-foreground">{description}</div> : null}
        </div>
        {children ? <div className="flex flex-col gap-3">{children}</div> : null}
        {footer ? <div className="flex flex-col gap-2">{footer}</div> : null}
      </form>
    </main>
  );
}
