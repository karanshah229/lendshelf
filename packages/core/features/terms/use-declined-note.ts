import { useEffect, useState } from 'react';

import { useSessionStore } from '../../stores/session';

/**
 * For the phone step: whether to say that the user was signed out for declining the terms.
 * Read once when the step opens, then cleared, so it shows only on the page they land on.
 */
export function useTermsDeclinedNote(): boolean {
  const [declined] = useState(() => useSessionStore.getState().termsDeclined);
  useEffect(() => {
    if (declined) useSessionStore.getState().setTermsDeclined(false);
  }, [declined]);
  return declined;
}
