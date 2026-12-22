import { assembleExport, type ExportFormat } from '@lendshelf/core/features/export/assemble';
import { fetchExportData } from '@lendshelf/core/features/export/fetch';
import { cn } from '@lendshelf/core/lib/utils';
import { useSessionStore } from '@lendshelf/core/stores/session';
import { Braces, ChevronRight, FileSpreadsheet, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/misc';
import { toastError } from '@/lib/toast';

import { downloadExportFile } from './download';

const OPTIONS: { format: ExportFormat; icon: LucideIcon; title: string; description: string }[] = [
  {
    format: 'csv',
    icon: FileSpreadsheet,
    title: 'Spreadsheet (CSV)',
    description:
      'One row per book: title, authors, ISBN, collection, status. Opens in Excel or Sheets.',
  },
  {
    format: 'json',
    icon: Braces,
    title: 'Full backup (JSON)',
    description:
      'Books, collections, loan history as lender and borrower, your reviews and your reading.',
  },
];

/** "Export your data": builds a CSV or JSON file in the browser and downloads it. */
export function ExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  const run = async (format: ExportFormat) => {
    const { user, profile } = useSessionStore.getState();
    if (!user || busy) return;
    setBusy(format);
    try {
      const data = await fetchExportData(user.uid, profile);
      const file = assembleExport(format, data);
      downloadExportFile(file);
      onOpenChange(false);
      toast.success(`Downloaded ${file.fileName}`);
    } catch (e) {
      toastError(e, 'Couldn’t create the export. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (busy ? undefined : onOpenChange(o))}>
      <DialogContent className="gap-4">
        <DialogHeader>
          <DialogTitle>Export your data</DialogTitle>
          <DialogDescription>The file is created on this device and downloaded.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {OPTIONS.map((o) => (
            <button
              key={o.format}
              type="button"
              onClick={() => void run(o.format)}
              disabled={!!busy}
              aria-label={`Export ${o.title}`}
              aria-busy={busy === o.format || undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none',
                busy && busy !== o.format && 'opacity-50'
              )}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
                <o.icon className="size-5" aria-hidden />
              </span>
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold">{o.title}</span>
                <span className="text-xs text-muted-foreground">{o.description}</span>
              </span>
              {busy === o.format ? (
                <Spinner label="Creating the export" />
              ) : (
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              )}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
