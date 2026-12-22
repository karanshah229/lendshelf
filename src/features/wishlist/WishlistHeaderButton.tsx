import { Heart } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { toast, toastError } from '@/lib/toast';
import { cn } from '@lendshelf/core/lib/utils';

import { setWishlisted } from '@lendshelf/core/features/shared/mutations';

/**
 * The Book's wishlist heart in the top-right of the header, the same on every single-book
 * view (Book page, a friend's Copy page). Its accessible name says the state, "Wishlist" or
 * "On wishlist", so a screen reader (and Maestro) hears which it is.
 */
export function WishlistHeaderButton({ workId, title }: { workId: string; title: string }) {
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

  return (
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      onPress={toggle}
      disabled={saving}
      accessibilityLabel={wishlisted ? 'On wishlist' : 'Wishlist'}
    >
      <Icon
        as={Heart}
        size={22}
        className={cn(wishlisted && 'text-rose-500')}
        fill={wishlisted ? 'currentColor' : 'transparent'}
      />
    </Button>
  );
}
