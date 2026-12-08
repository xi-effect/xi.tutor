import { bindingsEqual, detectPlatform } from '../binding';
import { shortcutActions } from '../catalog';
import { trackShortcutBindingEvent } from '../analytics';
import { getResolvedShortcuts, updateShortcutSettings } from '../runtime';
import { removeActionOverrides, upsertOverride } from '../settings';
import type {
  ResolvedShortcut,
  ShortcutBinding,
  ShortcutConflict,
  ShortcutSettingsDocument,
} from '../types';

export type BindingEdit = {
  actionId: string;
  mode: 'add' | 'replace';
  index: number;
};

function withoutOtherPlatforms(
  document: ShortcutSettingsDocument,
  actionId: string,
): ShortcutSettingsDocument {
  return {
    ...document,
    overrides: document.overrides.filter(
      (item) => item.actionId !== actionId || item.platform === 'all',
    ),
  };
}

function writeBindings(
  actionId: string,
  bindings: ShortcutBinding[],
  options: { systemGlobal?: boolean } = {},
): void {
  const current = getResolvedShortcuts().find((item) => item.action.id === actionId);
  const now = Date.now();
  updateShortcutSettings((document) =>
    upsertOverride(
      withoutOtherPlatforms(document, actionId),
      {
        actionId,
        platform: 'all',
        bindings,
        systemGlobal: options.systemGlobal ?? current?.systemGlobal,
        changedAt: now,
      },
      now,
    ),
  );
}

export function applyBindingEdit(
  edit: BindingEdit,
  binding: ShortcutBinding,
  conflicts: readonly ShortcutConflict[],
): void {
  const now = Date.now();
  const action = shortcutActions.find((item) => item.id === edit.actionId);
  updateShortcutSettings((document) => {
    let next = document;
    for (const conflict of conflicts) {
      if (
        conflict.actionId === 'board.viewport.wheelZoom' ||
        conflict.actionId === 'board.viewport.wheelPan' ||
        conflict.actionId === 'board.viewport.wheelPanX'
      ) {
        continue;
      }
      const owner = getResolvedShortcuts().find((item) => item.action.id === conflict.actionId);
      const remaining = (owner?.bindings ?? []).filter(
        (item) => !bindingsEqual(item, conflict.binding, detectPlatform()),
      );
      next = upsertOverride(
        withoutOtherPlatforms(next, conflict.actionId),
        {
          actionId: conflict.actionId,
          platform: 'all',
          bindings: remaining,
          changedAt: now,
        },
        now,
      );
    }
    const current = getResolvedShortcuts().find((item) => item.action.id === edit.actionId);
    const bindings = [...(current?.source === 'disabled' ? [] : (current?.bindings ?? []))];
    if (edit.mode === 'replace') bindings.splice(edit.index, 1, binding);
    else bindings.push(binding);
    return upsertOverride(
      withoutOtherPlatforms(next, edit.actionId),
      {
        actionId: edit.actionId,
        platform: 'all',
        bindings,
        systemGlobal: current?.systemGlobal,
        changedAt: now,
      },
      now,
    );
  });
  trackShortcutBindingEvent(
    edit.mode === 'add' ? 'SHORTCUT_BINDING_ADDED' : 'SHORTCUT_BINDING_CHANGED',
    action,
  );
  if (conflicts.length > 0) {
    trackShortcutBindingEvent('SHORTCUT_CONFLICT_RESOLVED', action, {
      resolution_type: 'reassign',
    });
  }
}

export function removeBinding(item: ResolvedShortcut, index: number): void {
  writeBindings(
    item.action.id,
    item.bindings.filter((_, bindingIndex) => bindingIndex !== index),
  );
  trackShortcutBindingEvent('SHORTCUT_BINDING_REMOVED', item.action);
}

export function disableBindings(item: ResolvedShortcut): void {
  writeBindings(item.action.id, []);
  trackShortcutBindingEvent('SHORTCUT_BINDING_DISABLED', item.action);
}

export function resetAction(item: ResolvedShortcut): void {
  updateShortcutSettings((document) => removeActionOverrides(document, item.action.id, Date.now()));
  trackShortcutBindingEvent('SHORTCUT_BINDING_RESET', item.action);
}

export function setSystemGlobal(item: ResolvedShortcut, enabled: boolean): void {
  writeBindings(
    item.action.id,
    item.bindings.length > 0 ? item.bindings : item.action.defaultBindings,
    {
      systemGlobal: enabled,
    },
  );
}
