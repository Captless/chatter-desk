import { useCallback, useState } from "react";

/**
 * Guards a dialog close when a form has unsaved text.
 * The caller renders a confirmation dialog while `confirming` is true.
 */
export function useDiscardConfirm(dirty: boolean, close: () => void) {
  const [confirming, setConfirming] = useState(false);

  const requestClose = useCallback(() => {
    if (dirty) setConfirming(true);
    else close();
  }, [dirty, close]);

  const confirmDiscard = useCallback(() => {
    setConfirming(false);
    close();
  }, [close]);

  const cancelDiscard = useCallback(() => setConfirming(false), []);

  return { confirming, requestClose, confirmDiscard, cancelDiscard };
}
