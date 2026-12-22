import { SearchX } from 'lucide-react';
import { Link } from 'react-router';

import { Page } from '@/components/page';
import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <Page title="Page not found">
      <EmptyState
        icon={SearchX}
        title="There’s nothing here"
        description="The link may be old, or the page was removed."
        action={
          <Button asChild variant="outline">
            <Link to="/">Go to Home</Link>
          </Button>
        }
      />
    </Page>
  );
}
