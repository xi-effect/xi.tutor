import { isElectronShell } from 'common.platform';
import { PRODUCT_ANALYTICS_EVENTS, trackProductEvent } from 'common.utils';
import { bindingInputType, detectPlatform } from './binding';
import type { ShortcutAction, ShortcutBinding } from './types';

const BOARD_INTERVAL_MS = 30_000;
const lastSent = new Map<string, number>();

function commonProps(action?: Pick<ShortcutAction, 'id' | 'category'>) {
  return {
    action_id: action?.id,
    category: action?.category,
    platform: detectPlatform(),
    app_type: isElectronShell() ? ('electron' as const) : ('web' as const),
  };
}

export function trackShortcutTriggered(
  action: ShortcutAction,
  input: {
    context: string;
    binding: ShortcutBinding;
    custom: boolean;
    systemGlobal: boolean;
    repeat: boolean;
  },
): void {
  if (input.repeat) return;
  const now = Date.now();
  if (action.category === 'board') {
    const previous = lastSent.get(action.id) ?? 0;
    if (now - previous < BOARD_INTERVAL_MS) return;
  }
  lastSent.set(action.id, now);
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_ACTION_TRIGGERED, {
    ...commonProps(action),
    context: input.context,
    input_type: bindingInputType(input.binding),
    is_custom: input.custom,
    is_system_global: input.systemGlobal,
    trigger_mode: action.triggerMode,
  });
}

export function trackShortcutSettingsOpened(): void {
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_SETTINGS_OPENED, commonProps());
}

export function trackShortcutBindingEvent(
  name:
    | 'SHORTCUT_BINDING_CHANGED'
    | 'SHORTCUT_BINDING_ADDED'
    | 'SHORTCUT_BINDING_REMOVED'
    | 'SHORTCUT_BINDING_DISABLED'
    | 'SHORTCUT_BINDING_RESET'
    | 'SHORTCUT_SETTINGS_RESET'
    | 'SHORTCUT_CONFLICT_DETECTED'
    | 'SHORTCUT_CONFLICT_RESOLVED'
    | 'SHORTCUT_GLOBAL_REGISTRATION_FAILED',
  action: Pick<ShortcutAction, 'id' | 'category'> | undefined,
  extra?: { conflict_type?: string; resolution_type?: string },
): void {
  const props = { ...commonProps(action), ...extra };
  switch (name) {
    case 'SHORTCUT_BINDING_CHANGED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_BINDING_CHANGED, props);
      return;
    case 'SHORTCUT_BINDING_ADDED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_BINDING_ADDED, props);
      return;
    case 'SHORTCUT_BINDING_REMOVED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_BINDING_REMOVED, props);
      return;
    case 'SHORTCUT_BINDING_DISABLED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_BINDING_DISABLED, props);
      return;
    case 'SHORTCUT_BINDING_RESET':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_BINDING_RESET, props);
      return;
    case 'SHORTCUT_SETTINGS_RESET':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_SETTINGS_RESET, props);
      return;
    case 'SHORTCUT_CONFLICT_DETECTED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_CONFLICT_DETECTED, props);
      return;
    case 'SHORTCUT_CONFLICT_RESOLVED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_CONFLICT_RESOLVED, props);
      return;
    case 'SHORTCUT_GLOBAL_REGISTRATION_FAILED':
      trackProductEvent(PRODUCT_ANALYTICS_EVENTS.SHORTCUT_GLOBAL_REGISTRATION_FAILED, props);
      return;
    default:
      return;
  }
}
