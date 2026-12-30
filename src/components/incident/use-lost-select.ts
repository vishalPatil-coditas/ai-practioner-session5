import { type FocusEvent, useLayoutEffect, useRef, useState } from "react";

/**
 * For a block whose drop-downs a live update takes away on resolve. `lost` turns true when one
 * went while it had focus, and `refused` is for the block to set when the server refused a change,
 * so that the block can say why. Both end with a reopen. The handlers go on the block.
 */
export function useLostSelect(resolved: boolean) {
  const focused = useRef<HTMLSelectElement>(null);
  const [lost, setLost] = useState(false);
  const [refused, setRefused] = useState(false);
  const [wasResolved, setWasResolved] = useState(resolved);

  if (resolved !== wasResolved) {
    setWasResolved(resolved);
    if (!resolved) {
      setLost(false);
      setRefused(false);
    }
  }

  useLayoutEffect(() => {
    if (!focused.current || focused.current.isConnected) return;
    focused.current = null;
    setLost(true);
  }, [resolved]);

  return {
    lost,
    refused,
    setRefused,
    onFocus({ target }: FocusEvent) {
      if (target instanceof HTMLSelectElement) focused.current = target;
    },
    onBlur({ target }: FocusEvent) {
      // The drop-down keeps the focus when only the window loses it.
      if (target !== document.activeElement) focused.current = null;
    },
  };
}
