import { canonicalBinding, expandModifiers, isTypingBinding } from './binding';
import type {
  Chord,
  ContextRegistration,
  HandlerRegistration,
  PlatformId,
  ResolvedShortcut,
  ShortcutAction,
  ShortcutBinding,
} from './types';

export interface DispatchInput {
  chord: Chord;
  repeat: boolean;
  composing: boolean;
  altGraph: boolean;
  editable: boolean;
  modal: boolean;
  platform: PlatformId;
  enabled: boolean;
  resolved: readonly ResolvedShortcut[];
  contexts: readonly ContextRegistration[];
  handlers: readonly Pick<HandlerRegistration, 'actionId' | 'instanceId'>[];
  systemOwned: ReadonlySet<string>;
}

export type DispatchPlan =
  | { type: 'ignore' }
  | { type: 'consume' }
  | {
      type: 'run';
      action: ShortcutAction;
      instanceId: string;
      binding: ShortcutBinding;
    };

function chordMatches(binding: ShortcutBinding, chord: Chord, platform: PlatformId): boolean {
  const mods = expandModifiers(binding.modifiers, platform);
  if (mods.control !== chord.control || mods.shift !== chord.shift) return false;
  if (mods.alt !== chord.alt || mods.meta !== chord.meta) return false;
  if (binding.inputs.length !== chord.inputs.length) return false;
  const wanted = new Set(binding.inputs.map(inputKey));
  return chord.inputs.every((input) => wanted.has(inputKey(input)));
}

function inputKey(input: Chord['inputs'][number]): string {
  if (input.type === 'keyboard') return `k:${input.code}`;
  if (input.type === 'mouse') return `m:${input.button}`;
  return `w:${input.axis}`;
}

function contextIsOpen(action: ShortcutAction, contexts: readonly ContextRegistration[]): boolean {
  const specific = action.contexts.filter((kind) => kind !== 'app');
  if (specific.length === 0) return action.contexts.includes('app');
  return specific.some((kind) => contexts.some((context) => context.kind === kind));
}

function blocked(contexts: readonly ContextRegistration[]): boolean {
  return contexts.some((context) => context.blocking);
}

export function planShortcut(input: DispatchInput): DispatchPlan {
  if (input.composing || input.altGraph) return { type: 'ignore' };
  if (input.chord.inputs.length === 0) return { type: 'ignore' };

  const matches: Array<{ resolved: ResolvedShortcut; binding: ShortcutBinding }> = [];
  for (const resolved of input.resolved) {
    if (resolved.action.passive) continue;
    if (!input.enabled && resolved.action.customizable && !resolved.action.bypassBlock) continue;
    for (const itemBinding of resolved.bindings) {
      if (!chordMatches(itemBinding, input.chord, input.platform)) continue;
      if (input.systemOwned.has(canonicalBinding(itemBinding, input.platform))) continue;
      matches.push({ resolved, binding: itemBinding });
    }
  }
  if (matches.length === 0) return { type: 'ignore' };

  const eligible = matches.filter(({ resolved, binding }) => {
    const action = resolved.action;
    if (!contextIsOpen(action, input.contexts)) return false;
    if (blocked(input.contexts) && !action.bypassBlock) return false;
    if (input.modal && !action.allowInModal && !action.bypassBlock) return false;
    if (input.editable && (!action.allowInEditable || isTypingBinding(binding))) return false;
    return true;
  });

  if (eligible.length === 0) return { type: 'ignore' };

  const actionIds = new Set(eligible.map((item) => item.resolved.action.id));
  if (actionIds.size > 1) return { type: 'consume' };

  const chosen = eligible[0];
  if (!chosen) return { type: 'ignore' };
  const action = chosen.resolved.action;
  if (input.repeat && action.triggerMode === 'press' && !action.allowRepeat) {
    return { type: 'consume' };
  }

  const instanceId = pickInstance(action, input.contexts);
  if (!instanceId) return action.executedBy === 'host' ? { type: 'ignore' } : { type: 'ignore' };
  const hasHandler = input.handlers.some(
    (handler) => handler.actionId === action.id && handler.instanceId === instanceId,
  );
  if (!hasHandler || action.executedBy === 'host') return { type: 'ignore' };
  const available = input.contexts
    .filter((context) => context.instanceId === instanceId)
    .every((context) => context.available?.(action.id) !== false);
  if (!available) return { type: 'ignore' };

  return {
    type: 'run',
    action,
    instanceId,
    binding: chosen.binding,
  };
}

function pickInstance(
  action: ShortcutAction,
  contexts: readonly ContextRegistration[],
): string | null {
  const relevant = contexts.filter((context) => action.contexts.includes(context.kind));
  if (relevant.length === 0) {
    return action.contexts.includes('app') ? 'app' : null;
  }
  const focused = relevant.filter((context) => context.focused?.() === true);
  if (focused.length === 1) return focused[0]?.instanceId ?? null;
  if (focused.length > 1) return null;
  if (relevant.length === 1) return relevant[0]?.instanceId ?? null;
  return null;
}
