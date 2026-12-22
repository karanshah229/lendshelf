import { errorMessage, isNetworkError } from '@lendshelf/core/lib/errors';
import { toast } from 'sonner';

export { toast };

/**
 * A friendly error toast for any thrown value (never a raw code), in the phone app's words.
 * With `retry`, a network error offers a Retry button and stays until it is used or closed.
 */
export function toastError(e: unknown, fallback?: string, opts: { retry?: () => void } = {}) {
  const message = errorMessage(e, fallback);
  const retry = opts.retry;
  if (retry && isNetworkError(e)) {
    toast.error(message, {
      duration: Infinity,
      action: { label: 'Retry', onClick: () => retry() },
    });
    return;
  }
  toast.error(message);
}
