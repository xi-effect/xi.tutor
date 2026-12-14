import {
  bindingInputType,
  bindingsEqual,
  canonicalBinding,
  expandModifiers,
  isBarePrimaryMouse,
  isPrefixBinding,
  wheelBinding,
} from './binding';
import type {
  BindingCheck,
  PlatformId,
  ShortcutAction,
  ShortcutBinding,
  ShortcutConflict,
  ShortcutModifier,
} from './types';

const OVERLAP_GROUPS: string[][] = [
  ['app', 'board', 'call', 'chat', 'presentation'],
  ['app', 'notes', 'call', 'chat'],
  ['annotation'],
  ['remote-control'],
];

export function contextsCanOverlap(left: readonly string[], right: readonly string[]): boolean {
  return OVERLAP_GROUPS.some(
    (group) =>
      left.some((context) => group.includes(context)) &&
      right.some((context) => group.includes(context)),
  );
}

function blockedCodes(platform: PlatformId): ShortcutBinding[] {
  const primary = (code: string, extra: ShortcutModifier[] = []): ShortcutBinding => ({
    modifiers: ['Primary', ...extra],
    inputs: [{ type: 'keyboard', code }],
  });
  const list = [
    primary('KeyT'),
    primary('KeyW'),
    primary('KeyN'),
    primary('KeyT', ['Shift']),
    primary('KeyN', ['Shift']),
    primary('KeyI', ['Shift']),
    primary('KeyJ', ['Shift']),
    {
      modifiers: ['Alt'] as ShortcutModifier[],
      inputs: [{ type: 'keyboard' as const, code: 'ArrowLeft' }],
    },
    {
      modifiers: ['Alt'] as ShortcutModifier[],
      inputs: [{ type: 'keyboard' as const, code: 'ArrowRight' }],
    },
    {
      modifiers: ['Control', 'Alt'] as ShortcutModifier[],
      inputs: [{ type: 'keyboard' as const, code: 'Escape' }],
    },
  ];
  if (platform === 'macos') {
    list.push(primary('KeyQ'), primary('KeyM'), primary('KeyH'), primary('KeyW'));
  }
  return list;
}

function unreliableCodes(): ShortcutBinding[] {
  const primary = (code: string, extra: ShortcutModifier[] = []): ShortcutBinding => ({
    modifiers: ['Primary', ...extra],
    inputs: [{ type: 'keyboard', code }],
  });
  return [
    primary('KeyL'),
    primary('KeyR'),
    primary('KeyV', ['Shift']),
    primary('KeyS', ['Shift']),
    primary('Digit0'),
    primary('KeyP'),
    primary('KeyF'),
    primary('KeyU'),
  ];
}

function isReservedNavigationWheel(value: ShortcutBinding, platform: PlatformId): boolean {
  if (value.inputs.length !== 1 || value.inputs[0]?.type !== 'wheel') return false;
  const reserved = [
    wheelBinding('vertical'),
    wheelBinding('vertical', ['Primary']),
    wheelBinding('vertical', ['Shift']),
    wheelBinding('horizontal'),
  ];
  const signature = canonicalBinding(value, platform);
  return reserved.some((item) => canonicalBinding(item, platform) === signature);
}

export function checkBinding(value: ShortcutBinding, platform: PlatformId): BindingCheck {
  if (value.inputs.length === 0) {
    return { restriction: 'blocked', reason: 'empty' };
  }
  if (isReservedNavigationWheel(value, platform)) {
    return { restriction: 'blocked', reason: 'navigation' };
  }
  if (isBarePrimaryMouse(value)) {
    return { restriction: 'blocked', reason: 'bare-mouse' };
  }
  if (
    blockedCodes(platform).some((blocked) => bindingsEqual(blocked, value, platform)) ||
    canonicalBinding(value, platform) ===
      canonicalBinding(
        {
          modifiers: ['Control', 'Alt'],
          inputs: [{ type: 'keyboard', code: 'Escape' }],
        },
        platform,
      )
  ) {
    return { restriction: 'blocked', reason: 'system' };
  }
  if (unreliableCodes().some((item) => bindingsEqual(item, value, platform))) {
    return { restriction: 'unreliable', reason: 'browser' };
  }
  const mods = expandModifiers(value.modifiers, platform);
  if (
    mods.alt &&
    mods.control &&
    value.inputs.length === 1 &&
    value.inputs[0]?.type === 'keyboard'
  ) {
    const code = value.inputs[0].code;
    if (code.startsWith('Key') || code.startsWith('Digit')) {
      return { restriction: 'unreliable', reason: 'altgraph' };
    }
  }
  return { restriction: null, reason: null };
}

export function findConflicts(input: {
  actionId: string;
  binding: ShortcutBinding;
  triggerMode: ShortcutAction['triggerMode'];
  contexts: readonly string[];
  others: Array<{
    actionId: string;
    binding: ShortcutBinding;
    triggerMode: ShortcutAction['triggerMode'];
    contexts: readonly string[];
  }>;
  platform: PlatformId;
}): ShortcutConflict[] {
  const conflicts: ShortcutConflict[] = [];
  for (const other of input.others) {
    if (other.actionId === input.actionId) continue;
    if (!contextsCanOverlap(input.contexts, other.contexts)) continue;
    if (bindingsEqual(input.binding, other.binding, input.platform)) {
      conflicts.push({
        kind: input.triggerMode !== other.triggerMode ? 'trigger' : 'exact',
        actionId: other.actionId,
        binding: other.binding,
      });
      continue;
    }
    if (
      isPrefixBinding(input.binding, other.binding, input.platform) ||
      isPrefixBinding(other.binding, input.binding, input.platform)
    ) {
      conflicts.push({ kind: 'prefix', actionId: other.actionId, binding: other.binding });
    }
  }
  return conflicts;
}

export function bindingSignature(value: ShortcutBinding): string {
  return `${bindingInputType(value)}:${canonicalBinding(value)}`;
}
