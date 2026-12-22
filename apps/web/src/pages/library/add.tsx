import { Construction } from 'lucide-react';

import { Page } from '@/components/page';
import { EmptyState } from '@/components/states';

/** Placeholder until this page is built. */
export default function AddPage() {
  return (
    <Page title="Add a book">
      <EmptyState
        icon={Construction}
        title="Coming soon"
        description="This page isn’t on the web yet."
      />
    </Page>
  );
}
