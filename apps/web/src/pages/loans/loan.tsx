import { useLoan } from '@lendshelf/core/hooks/use-loans';
import { BookX } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { Page } from '@/components/page';
import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { LoanDetails } from '@/features/loans/loan-details';

/** One loan: its state, the other person, dates and every action for my role. */
export default function LoanPage() {
  const { loanId } = useParams<{ loanId: string }>();
  const [params] = useSearchParams();
  const { loan, loading, error } = useLoan(loanId);
  const navigate = useNavigate();

  let body;
  if (loading) {
    body = (
      <div
        role="status"
        aria-label="Loading the loan"
        className="grid gap-6 md:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
    );
  } else if (!loan || error) {
    body = (
      <EmptyState
        icon={BookX}
        title="This isn’t shared with you any more"
        description="The loan was removed, or you’re no longer part of it."
        action={
          <Button
            variant="outline"
            onClick={() => {
              if (window.history.state?.idx > 0) void navigate(-1);
              else void navigate('/loans');
            }}
          >
            Back
          </Button>
        }
      />
    );
  } else {
    body = <LoanDetails loan={loan} focusReview={params.get('review') === '1'} />;
  }

  return (
    <Page title="Loan" back width="wide">
      {body}
    </Page>
  );
}
