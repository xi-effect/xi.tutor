import { canonicalBinding } from './binding';
import { dynamicCameraBindings } from './cameraDefaults';
import { contextsCanOverlap, findConflicts } from './conflict';
import { shortcutActions } from './catalog';
import type {
  PlatformId,
  ResolvedShortcut,
  ShortcutAction,
  ShortcutBinding,
  ShortcutSettingsDocument,
} from './types';

const RESERVED_WHEEL_ACTIONS = new Set([
  'board.viewport.wheelZoom',
  'board.viewport.wheelPan',
  'board.viewport.wheelPanX',
]);

export function resolveShortcut(
  action: ShortcutAction,
  settings: ShortcutSettingsDocument,
  platform: PlatformId,
): ResolvedShortcut {
  void platform;
  if (RESERVED_WHEEL_ACTIONS.has(action.id)) {
    return {
      action,
      bindings: defaultBindingsFor(action),
      source: 'default',
      systemGlobal: false,
    };
  }
  const common = settings.overrides.find(
    (item) => item.actionId === action.id && item.platform === 'all',
  );
  const legacy = settings.overrides
    .filter((item) => item.actionId === action.id && item.platform !== 'all')
    .sort((left, right) => right.changedAt - left.changedAt)[0];
  const chosen = common ?? legacy;
  const systemGlobal = Boolean(
    settings.enabled && chosen?.systemGlobal && action.allowSystemGlobal,
  );
  if (!chosen) {
    return {
      action,
      bindings: defaultBindingsFor(action),
      source: 'default',
      systemGlobal: false,
    };
  }
  if (chosen.bindings.length === 0) {
    return { action, bindings: [], source: 'disabled', systemGlobal: false };
  }
  return {
    action,
    bindings: chosen.bindings,
    source: 'custom',
    systemGlobal,
  };
}

/**
 * Пользовательская комбинация важнее новой системной.
 * Конфликтующий дефолт в общий набор не попадает.
 */
export function resolveAllShortcuts(
  settings: ShortcutSettingsDocument,
  platform: PlatformId,
  actions: readonly ShortcutAction[] = shortcutActions,
): ResolvedShortcut[] {
  const resolved = actions.map((action) => resolveShortcut(action, settings, platform));
  return resolved.map((item) => {
    if (item.source !== 'default' || RESERVED_WHEEL_ACTIONS.has(item.action.id)) return item;
    const bindings = item.bindings.filter((itemBinding) => {
      const owner = resolved.find(
        (other) =>
          other.action.id !== item.action.id &&
          other.source !== 'default' &&
          other.bindings.some(
            (binding) =>
              canonicalBinding(binding, platform) === canonicalBinding(itemBinding, platform),
          ) &&
          contextsCanOverlap(other.action.contexts, item.action.contexts),
      );
      return !owner;
    });
    return { ...item, bindings };
  });
}

function defaultBindingsFor(action: ShortcutAction): ShortcutBinding[] {
  const dynamic = dynamicCameraBindings();
  if (Object.prototype.hasOwnProperty.call(dynamic, action.id)) {
    return dynamic[action.id] ?? [];
  }
  return action.defaultBindings;
}

export function conflictsForBinding(input: {
  actionId: string;
  binding: ShortcutBinding;
  settings: ShortcutSettingsDocument;
  platform: PlatformId;
  actions?: readonly ShortcutAction[];
}): ReturnType<typeof findConflicts> {
  const actions = input.actions ?? shortcutActions;
  const action = actions.find((item) => item.id === input.actionId);
  if (!action) return [];
  const resolved = resolveAllShortcuts(input.settings, input.platform, actions);
  const others = resolved.flatMap((item) =>
    item.bindings.map((binding) => ({
      actionId: item.action.id,
      binding,
      triggerMode: item.action.triggerMode,
      contexts: item.action.contexts,
    })),
  );
  return findConflicts({
    actionId: action.id,
    binding: input.binding,
    triggerMode: action.triggerMode,
    contexts: action.contexts,
    others,
    platform: input.platform,
  });
}
