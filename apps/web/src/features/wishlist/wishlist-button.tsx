import { setWishlisted } from '@lendshelf/core/features/shared/mutations';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { cn } from '@lendshelf/core/lib/utils';
import { Heart } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { toast, toastError } from '@/lib/toast';

/** Adds or removes a Book from my wishlist, with the phone app's toasts. */
export function useWishlistToggle(workId: string, title: string) {
  const uid = useUid();
  const { isWishlisted } = useWatches();
  const wishlisted = isWishlisted(workId);
  const [saving, setSaving] = useState(false);
  const toggle = async () => {
    setSaving(true);
    try {
      await setWishlisted(uid, { workId, title }, !wishlisted);
      toast.success(wishlisted ? 'Removed from your wishlist' : 'Added to your wishlist', {
        description: wishlisted ? undefined : 'We’ll let you know when someone you know adds it.',
      });
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };
  return { wishlisted, saving, toggle };
}

/**
 * The Book's wishlist heart, the same on every single-book page (Book, a friend's Copy). Its
 * name says the state: "Wishlist" or "On wishlist".
 */
export function WishlistButton({ workId, title }: { workId: string; title: string }) {
  const { wishlisted, saving, toggle } = useWishlistToggle(workId, title);
  return (
    <Button variant="outline" onClick={() => void toggle()} disabled={saving}>
      <Heart
        aria-hidden
        className={cn(wishlisted && 'text-rose-500')}
        fill={wishlisted ? 'currentColor' : 'transparent'}
      />
      {wishlisted ? 'On wishlist' : 'Wishlist'}
    </Button>
  );
}
