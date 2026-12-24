import { acceptPushAsk } from '@lendshelf/core/features/push-ask/ask';
import { usePushAskStore } from '@lendshelf/core/features/push-ask/store';
import { useEffect } from 'react';

import { toast, toastError } from '@/lib/toast';

const TOAST_ID = 'lendshelf-push-ask';

/**
 * The gentle, one-time "Turn on" after a borrow request or a lend (`askForPushInContext` in the
 * core decides when: once per user on this device, only while the browser can still ask).
 * "Turn on" is the tap that shows the browser's dialog. Mount once in the signed-in shell.
 */
export function PushAskToast() {
  const pending = usePushAskStore((s) => s.pending);

  useEffect(() => {
    if (!pending) return;
    const close = () => usePushAskStore.getState().close();
    toast(pending.copy.title, {
      id: TOAST_ID,
      description: pending.copy.body,
      duration: 15_000,
      action: {
        label: 'Turn on',
        onClick: () => {
          close();
          acceptPushAsk(pending.uid).catch((e: unknown) => toastError(e));
        },
      },
      cancel: { label: 'Not now', onClick: close },
      onDismiss: close,
      onAutoClose: close,
    });
  }, [pending]);

  return null;
}
