export const SHORTCUT_SCHEMA_VERSION = 1 as const;

export const SHORTCUT_STORAGE_KEY = 'shortcuts';

export type PlatformId = 'macos' | 'windows' | 'linux' | 'unknown';

export type ShortcutModifier = 'Primary' | 'Control' | 'Shift' | 'Alt' | 'Meta';

export type ShortcutPlatform = 'all' | 'macos' | 'windows' | 'linux';

export type ShortcutInput =
  | { type: 'keyboard'; code: string }
  | { type: 'mouse'; button: number }
  | { type: 'wheel'; axis: 'vertical' | 'horizontal' };

export interface ShortcutBinding {
  modifiers: ShortcutModifier[];
  inputs: ShortcutInput[];
}

export interface ShortcutOverride {
  actionId: string;
  platform: ShortcutPlatform;
  /** Пустой массив — горячие клавиши действия выключены. */
  bindings: ShortcutBinding[];
  systemGlobal?: boolean;
  changedAt: number;
}

export interface ShortcutSettingsDocument {
  schemaVersion: typeof SHORTCUT_SCHEMA_VERSION;
  enabled: boolean;
  updatedAt: number;
  overrides: ShortcutOverride[];
}

export type ContextKind =
  | 'app'
  | 'board'
  | 'call'
  | 'notes'
  | 'chat'
  | 'presentation'
  | 'annotation'
  | 'remote-control'
  | 'editable'
  | 'modal'
  | 'shortcut-capture';

export type TriggerMode = 'press' | 'hold' | 'wheel';

export type ShortcutExecution = 'engine' | 'host';

export interface ShortcutAction {
  id: string;
  category: string;
  titleKey: string;
  descriptionKey?: string;
  contexts: ContextKind[];
  defaultBindings: ShortcutBinding[];
  customizable: boolean;
  allowInEditable: boolean;
  allowInModal: boolean;
  allowRepeat: boolean;
  triggerMode: TriggerMode;
  /** Не отключается блокирующим контекстом и мастер-переключателем. */
  bypassBlock: boolean;
  allowSystemGlobal: boolean;
  sensitive: boolean;
  /**
   * Показывается в настройках и участвует в конфликтах,
   * но само по себе не перехватывает ввод.
   */
  passive: boolean;
  executedBy: ShortcutExecution;
  /** Идентификатор команды библиотеки, чей ярлык нужно синхронизировать. */
  host?: { library: 'board'; kind: 'tool' | 'action'; id: string };
}

export interface ResolvedShortcut {
  action: ShortcutAction;
  bindings: ShortcutBinding[];
  source: 'default' | 'custom' | 'disabled';
  systemGlobal: boolean;
}

export type BindingRestriction = 'blocked' | 'unreliable';

export interface BindingCheck {
  restriction: BindingRestriction | null;
  reason: string | null;
}

export type ConflictKind = 'exact' | 'prefix' | 'trigger';

export interface ShortcutConflict {
  kind: ConflictKind;
  actionId: string;
  binding: ShortcutBinding;
}

export type ShortcutPhase = 'press' | 'start' | 'end';

export interface ShortcutInvocation {
  phase: ShortcutPhase;
  actionId: string;
  instanceId: string;
  binding: ShortcutBinding;
  repeat: boolean;
  systemGlobal: boolean;
}

export type ShortcutHandler = (
  invocation: ShortcutInvocation,
) => boolean | void | Promise<boolean | void>;

export interface Chord {
  control: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
  inputs: ShortcutInput[];
}

export interface ContextRegistration {
  id: string;
  kind: ContextKind;
  instanceId: string;
  blocking: boolean;
  focused?: () => boolean;
  available?: (actionId: string) => boolean;
}

export interface HandlerRegistration {
  actionId: string;
  instanceId: string;
  handle: ShortcutHandler;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
