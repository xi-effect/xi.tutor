import { useSyncExternalStore } from 'react';

/**
 * The share toolbar is a separate always-on-top window. While it is open it
 * already shows who is in control, so the call window must not repeat that.
 */
let present = false;
const listeners = new Set<() => void>();

export function setShareToolbarPresent(next: boolean): void {
  if (present === next) return;
  present = next;
  for (const listener of listeners) listener();
}

export function useShareToolbarPresent(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => present,
  );
}
