import type { AskTarget } from '@lendshelf/core/features/copy/ask-target';

/**
 * CONTRACT (built by the discover area; used by Home, Browse, Book, Person and the Copy page):
 * the "Ask <first name> to borrow" dialog. Open while `target` is set; sends the request,
 * then opens WhatsApp, as the Expo app's src/features/copy/AskDialog.tsx does.
 */
export function AskDialog(_props: {
  target: AskTarget | null;
  onOpenChange(open: boolean): void;
  onSent?(loanId: string): void;
}) {
  return null;
}
