import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  getResolvedShortcuts,
  getSaveStatus,
  getShortcutRevision,
  getShortcutSettings,
  registerShortcutContext,
  registerShortcutHandler,
  subscribeShortcuts,
} from '../runtime';
import type { ContextKind, ShortcutHandler } from '../types';

export function useShortcutRevision(): number {
  return useSyncExternalStore(subscribeShortcuts, getShortcutRevision, getShortcutRevision);
}

export function useShortcutSettings() {
  const revision = useShortcutRevision();
  return {
    revision,
    settings: getShortcutSettings(),
    resolved: getResolvedShortcuts(),
    saveStatus: getSaveStatus(),
  };
}

export function useShortcutScope(scope: {
  kind: ContextKind;
  instanceId: string;
  blocking?: boolean;
  focused?: () => boolean;
  available?: (actionId: string) => boolean;
  handlers: Record<string, ShortcutHandler>;
}): void {
  const handlersRef = useRef(scope.handlers);
  handlersRef.current = scope.handlers;
  const focusedRef = useRef(scope.focused);
  focusedRef.current = scope.focused;
  const availableRef = useRef(scope.available);
  availableRef.current = scope.available;
  const actionIds = Object.keys(scope.handlers).sort().join('|');

  useEffect(() => {
    const unregisterContext = registerShortcutContext({
      id: `${scope.kind}:${scope.instanceId}`,
      kind: scope.kind,
      instanceId: scope.instanceId,
      blocking: scope.blocking ?? false,
      focused: () => focusedRef.current?.() ?? false,
      available: (actionId) => availableRef.current?.(actionId) !== false,
    });
    const unregisterHandlers = actionIds
      .split('|')
      .filter(Boolean)
      .map((actionId) =>
        registerShortcutHandler({
          actionId,
          instanceId: scope.instanceId,
          handle: (invocation) => handlersRef.current[actionId]?.(invocation),
        }),
      );
    return () => {
      unregisterHandlers.forEach((unregister) => unregister());
      unregisterContext();
    };
  }, [actionIds, scope.blocking, scope.instanceId, scope.kind]);
}
