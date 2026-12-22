import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Text } from '@/components/ui/text';
import { toast, toastError } from '@/lib/toast';

import { setWishlisted } from '@lendshelf/core/features/shared/mutations';

import {
  wishlistPromptCopy,
  type WishlistMatch,
} from '@lendshelf/core/features/add/wishlist-prompt';

/**
 * Asks to take the Books just added off my wishlist (E11). "Remove" is the default answer;
 * "Keep on wishlist" (or Back / Escape) leaves the wishlist as it is.
 */
export function WishlistPrompt({
  uid,
  open,
  matches,
  onClose,
}: {
  uid: string;
  open: boolean;
  /** Wishlist entries for the Books just added (kept after closing so the fade-out has words). */
  matches: readonly WishlistMatch[];
  onClose(): void;
}) {
  const text = matches.length ? wishlistPromptCopy(matches) : null;

  const remove = async () => {
    const answered = [...matches];
    const removed = wishlistPromptCopy(answered).removed;
    onClose();
    try {
      await Promise.all(answered.map((m) => setWishlisted(uid, m, false)));
      toast.success(removed);
    } catch (e) {
      toastError(e, 'Couldn’t update your wishlist. Please try again.');
    }
  };

  return (
    <AlertDialog
      open={open && text !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{text?.title}</AlertDialogTitle>
          <AlertDialogDescription>{text?.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{text?.keep}</Text>
          </AlertDialogCancel>
          <AlertDialogAction onPress={() => void remove()}>
            <Text>{text?.remove}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
