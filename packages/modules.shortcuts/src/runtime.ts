import { canonicalBinding, detectPlatform, isModifierCode } from './binding';
import { storeCameraWheelMode, type CameraWheelMode } from './cameraDefaults';
import { shortcutActions } from './catalog';
import { planShortcut } from './engine';
import { resolveAllShortcuts } from './resolve';
import { defaultShortcutSettings } from './settings';
import { trackShortcutTriggered } from './analytics';
import type {
  Chord,
  ContextRegistration,
  HandlerRegistration,
  SaveStatus,
  ShortcutBinding,
  ShortcutHandler,
  ShortcutInput,
  ShortcutInvocation,
  ShortcutSettingsDocument,
} from './types';

interface HoldState {
  actionId: string;
  instanceId: string;
  binding: ShortcutBinding;
  key: string;
}

const contexts = new Map<string, ContextRegistration>();
const handlers = new Map<string, HandlerRegistration>();
const pressedKeys = new Set<string>();
const pressedButtons = new Set<number>();
const systemOwned = new Set<string>();
const listeners = new Set<() => void>();
const holds: HoldState[] = [];

let settings: ShortcutSettingsDocument = defaultShortcutSettings();
let revision = 0;
let saveStatus: SaveStatus = 'idle';
let installed = 0;
let capture: ((event: Event, chord: Chord) => void) | null = null;
let commandWasDown = false;
const consumedButtons = new Set<number>();

function handlerKey(actionId: string, instanceId: string): string {
  return `${actionId}:${instanceId}`;
}

function emit(): void {
  revision += 1;
  listeners.forEach((listener) => listener());
}

export function subscribeShortcuts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getShortcutRevision(): number {
  return revision;
}

export function getShortcutSettings(): ShortcutSettingsDocument {
  return settings;
}

export function getSaveStatus(): SaveStatus {
  return saveStatus;
}

export function setSaveStatus(status: SaveStatus): void {
  if (saveStatus === status) return;
  saveStatus = status;
  emit();
}

export function replaceShortcutSettings(next: ShortcutSettingsDocument): void {
  settings = next;
  emit();
}

export function setCameraWheelMode(mode: CameraWheelMode): void {
  if (!storeCameraWheelMode(mode)) return;
  emit();
}

export function updateShortcutSettings(
  recipe: (document: ShortcutSettingsDocument) => ShortcutSettingsDocument,
): void {
  settings = recipe(settings);
  emit();
}

export function getResolvedShortcuts() {
  return resolveAllShortcuts(settings, detectPlatform(), shortcutActions);
}

export function registerShortcutContext(registration: ContextRegistration): () => void {
  contexts.set(registration.id, registration);
  return () => {
    contexts.delete(registration.id);
    endHoldsFor(registration.instanceId);
  };
}

export function registerShortcutHandler(registration: HandlerRegistration): () => void {
  const key = handlerKey(registration.actionId, registration.instanceId);
  handlers.set(key, registration);
  return () => {
    if (handlers.get(key) === registration) handlers.delete(key);
    endHoldsForAction(registration.actionId, registration.instanceId);
  };
}

export function setShortcutCapture(listener: ((event: Event, chord: Chord) => void) | null): void {
  capture = listener;
  if (listener) releaseHolds();
}

export function setSystemOwnedChords(keys: readonly string[]): void {
  systemOwned.clear();
  keys.forEach((key) => systemOwned.add(key));
}

export function currentChord(event?: {
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}): Chord {
  const inputs: ShortcutInput[] = [
    ...[...pressedKeys]
      .filter((code) => !isModifierCode(code))
      .map((code) => ({ type: 'keyboard' as const, code })),
    ...[...pressedButtons].map((button) => ({ type: 'mouse' as const, button })),
  ];
  return {
    control: event?.ctrlKey ?? false,
    shift: event?.shiftKey ?? false,
    alt: event?.altKey ?? false,
    meta: event?.metaKey ?? false,
    inputs,
  };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return !target.readOnly && !target.disabled;
  }
  if (target.closest('math-field, [data-math-editor]')) return true;
  return target.isContentEditable;
}

function isModalOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[aria-modal="true"], dialog[open]'));
}

function invoke(invocation: ShortcutInvocation, handle: ShortcutHandler | undefined): boolean {
  if (!handle) return false;
  const result = handle(invocation);
  return result !== false;
}

function dispatchChord(chord: Chord, repeat: boolean, event: Event, editable: boolean): boolean {
  const platform = detectPlatform();
  const resolved = resolveAllShortcuts(settings, platform, shortcutActions);
  const plan = planShortcut({
    chord,
    repeat,
    composing:
      event instanceof KeyboardEvent ? event.isComposing || event.key === 'Process' : false,
    altGraph: event instanceof KeyboardEvent ? event.getModifierState('AltGraph') : false,
    editable,
    modal: isModalOpen(),
    platform,
    enabled: settings.enabled,
    resolved,
    contexts: [...contexts.values()],
    handlers: [...handlers.values()],
    systemOwned,
  });
  if (plan.type === 'consume') return true;
  if (plan.type !== 'run') return false;
  const handle = handlers.get(handlerKey(plan.action.id, plan.instanceId))?.handle;
  const phase = plan.action.triggerMode === 'hold' ? 'start' : 'press';
  const handled = invoke(
    {
      phase,
      actionId: plan.action.id,
      instanceId: plan.instanceId,
      binding: plan.binding,
      repeat,
      systemGlobal: false,
    },
    handle,
  );
  if (!handled) return false;
  if (phase === 'start') {
    holds.push({
      actionId: plan.action.id,
      instanceId: plan.instanceId,
      binding: plan.binding,
      key: canonicalBinding(plan.binding, platform),
    });
  }
  const context = plan.action.contexts.find((kind) =>
    [...contexts.values()].some((item) => item.kind === kind),
  );
  const resolvedAction = resolved.find((item) => item.action.id === plan.action.id);
  trackShortcutTriggered(plan.action, {
    context: context ?? plan.action.contexts[0] ?? 'app',
    binding: plan.binding,
    custom: resolvedAction?.source === 'custom',
    systemGlobal: false,
    repeat,
  });
  return true;
}

function releaseHolds(): void {
  const active = holds.splice(0, holds.length);
  for (const hold of active) {
    const handle = handlers.get(handlerKey(hold.actionId, hold.instanceId))?.handle;
    invoke(
      {
        phase: 'end',
        actionId: hold.actionId,
        instanceId: hold.instanceId,
        binding: hold.binding,
        repeat: false,
        systemGlobal: false,
      },
      handle,
    );
  }
  pressedKeys.clear();
  commandWasDown = false;
  pressedButtons.clear();
}

function endHoldsFor(instanceId: string): void {
  const ending = holds.filter((hold) => hold.instanceId === instanceId);
  for (const hold of ending) {
    const index = holds.indexOf(hold);
    if (index >= 0) holds.splice(index, 1);
    const handle = handlers.get(handlerKey(hold.actionId, hold.instanceId))?.handle;
    invoke(
      {
        phase: 'end',
        actionId: hold.actionId,
        instanceId: hold.instanceId,
        binding: hold.binding,
        repeat: false,
        systemGlobal: false,
      },
      handle,
    );
  }
}

function endHoldsForAction(actionId: string, instanceId: string): void {
  const ending = holds.filter(
    (hold) => hold.actionId === actionId && hold.instanceId === instanceId,
  );
  for (const hold of ending) {
    const index = holds.indexOf(hold);
    if (index >= 0) holds.splice(index, 1);
    const handle = handlers.get(handlerKey(hold.actionId, hold.instanceId))?.handle;
    invoke(
      {
        phase: 'end',
        actionId: hold.actionId,
        instanceId: hold.instanceId,
        binding: hold.binding,
        repeat: false,
        systemGlobal: false,
      },
      handle,
    );
  }
}

function endReleasedHolds(chord: Chord): void {
  const ending = holds.filter((hold) => !holdMatches(hold, chord));
  for (const hold of ending) {
    const index = holds.indexOf(hold);
    if (index >= 0) holds.splice(index, 1);
    const handle = handlers.get(handlerKey(hold.actionId, hold.instanceId))?.handle;
    invoke(
      {
        phase: 'end',
        actionId: hold.actionId,
        instanceId: hold.instanceId,
        binding: hold.binding,
        repeat: false,
        systemGlobal: false,
      },
      handle,
    );
  }
}

function sameInput(input: ShortcutInput, item: ShortcutInput): boolean {
  if (input.type !== item.type) return false;
  if (input.type === 'keyboard' && item.type === 'keyboard') return input.code === item.code;
  if (input.type === 'mouse' && item.type === 'mouse') return input.button === item.button;
  return input.type === 'wheel' && item.type === 'wheel' && input.axis === item.axis;
}

function holdMatches(hold: HoldState, chord: Chord): boolean {
  const needed = hold.binding.inputs.every((input) =>
    chord.inputs.some((item) => sameInput(input, item)),
  );
  if (!needed) return false;
  return chordHasModifiers(hold.binding, chord);
}

function chordHasModifiers(binding: ShortcutBinding, chord: Chord): boolean {
  const platform = detectPlatform();
  const expanded = canonicalBinding(binding, platform);
  const synthetic = canonicalBinding(
    {
      modifiers: [
        ...(chord.control ? (['Control'] as const) : []),
        ...(chord.shift ? (['Shift'] as const) : []),
        ...(chord.alt ? (['Alt'] as const) : []),
        ...(chord.meta ? (['Meta'] as const) : []),
      ],
      inputs: binding.inputs,
    },
    platform,
  );
  return expanded === synthetic;
}

function consume(event: Event): void {
  if ('preventDefault' in event) event.preventDefault();
  event.stopPropagation();
}

/** Песочница справочника использует свой редактор и не должна занимать сочетания доски и звонка. */
function eventInNavigationSandbox(event: Event): boolean {
  const target = event.target;
  return target instanceof Element && target.closest('[data-board-navigation-sandbox]') !== null;
}

/** macOS can suppress letter keyup events while Command is held. */
function reconcileCommandKeys(event: KeyboardEvent): void {
  if (detectPlatform() !== 'macos') return;
  if (
    commandWasDown &&
    (!event.metaKey || (event.type === 'keydown' && !event.repeat && !isModifierCode(event.code)))
  ) {
    // Each fresh Command keystroke starts a new chord: releases of earlier
    // letters cannot be observed reliably. Plain multi-key chords are unchanged.
    pressedKeys.clear();
    endReleasedHolds(currentChord(event));
  }
  commandWasDown = event.metaKey;
}

function onKeyDown(event: KeyboardEvent): void {
  if (eventInNavigationSandbox(event)) return;
  reconcileCommandKeys(event);
  if (!isModifierCode(event.code)) pressedKeys.add(event.code);
  const chord = currentChord(event);
  if (capture) {
    capture(event, chord);
    consume(event);
    return;
  }
  if (dispatchChord(chord, event.repeat, event, isEditableTarget(event.target))) consume(event);
}

function onKeyUp(event: KeyboardEvent): void {
  if (eventInNavigationSandbox(event)) return;
  reconcileCommandKeys(event);
  pressedKeys.delete(event.code);
  const chord = currentChord(event);
  if (capture) {
    capture(event, chord);
    return;
  }
  endReleasedHolds(chord);
}

function onMouseDown(event: MouseEvent): void {
  if (eventInNavigationSandbox(event)) return;
  pressedButtons.add(event.button);
  const chord = currentChord(event);
  if (capture) {
    capture(event, chord);
    consume(event);
    consumedButtons.add(event.button);
    return;
  }
  if (dispatchChord(chord, false, event, isEditableTarget(event.target))) {
    consume(event);
    consumedButtons.add(event.button);
  }
}

function onMouseUp(event: MouseEvent): void {
  if (eventInNavigationSandbox(event)) return;
  pressedButtons.delete(event.button);
  const chord = currentChord(event);
  if (capture) {
    capture(event, chord);
    return;
  }
  endReleasedHolds(chord);
  consumedButtons.delete(event.button);
}

function onWheel(event: WheelEvent): void {
  if (eventInNavigationSandbox(event)) return;
  if (!capture) return;
  const axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? 'horizontal' : 'vertical';
  const chord = currentChord(event);
  chord.inputs = [
    ...chord.inputs.filter((input) => input.type !== 'wheel'),
    { type: 'wheel', axis },
  ];
  capture(event, chord);
  consume(event);
}

function onAuxClick(event: MouseEvent): void {
  if (!consumedButtons.has(event.button)) return;
  consume(event);
}

function onBlur(): void {
  releaseHolds();
}

function onVisibility(): void {
  if (document.visibilityState === 'hidden') releaseHolds();
}

export function installShortcutInput(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  installed += 1;
  if (installed > 1) {
    return () => {
      installed -= 1;
    };
  }
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('mousedown', onMouseDown, true);
  window.addEventListener('mouseup', onMouseUp, true);
  window.addEventListener('auxclick', onAuxClick, true);
  window.addEventListener('wheel', onWheel, { capture: true, passive: false });
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    installed -= 1;
    if (installed > 0) return;
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('mousedown', onMouseDown, true);
    window.removeEventListener('mouseup', onMouseUp, true);
    window.removeEventListener('auxclick', onAuxClick, true);
    window.removeEventListener('wheel', onWheel, true);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onVisibility);
    releaseHolds();
  };
}

export function runSystemShortcut(actionId: string): boolean {
  const action = shortcutActions.find((item) => item.id === actionId);
  if (!action || action.passive) return false;
  if (!settings.enabled && action.customizable && !action.bypassBlock) return false;
  const platform = detectPlatform();
  const resolved = resolveAllShortcuts(settings, platform, shortcutActions).find(
    (item) => item.action.id === actionId,
  );
  if (!resolved || resolved.bindings.length === 0) return false;
  const registration = [...contexts.values()].find(
    (context) => action.contexts.includes(context.kind) && context.available?.(action.id) !== false,
  );
  const instanceId = registration?.instanceId;
  if (!instanceId) return false;
  const handle = handlers.get(handlerKey(actionId, instanceId))?.handle;
  const handled = invoke(
    {
      phase: 'press',
      actionId,
      instanceId,
      binding: resolved.bindings[0] ?? { modifiers: [], inputs: [] },
      repeat: false,
      systemGlobal: true,
    },
    handle,
  );
  if (!handled) return false;
  trackShortcutTriggered(action, {
    context: registration?.kind ?? 'call',
    binding: resolved.bindings[0] ?? { modifiers: [], inputs: [] },
    custom: resolved.source === 'custom',
    systemGlobal: true,
    repeat: false,
  });
  return true;
}

export function resetShortcutRuntime(): void {
  contexts.clear();
  handlers.clear();
  pressedKeys.clear();
  commandWasDown = false;
  pressedButtons.clear();
  systemOwned.clear();
  holds.splice(0, holds.length);
  settings = defaultShortcutSettings();
  saveStatus = 'idle';
  capture = null;
  storeCameraWheelMode('zoom');
  emit();
}
