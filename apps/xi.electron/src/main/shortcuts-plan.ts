export interface ShortcutSyncEntry {
  actionId: string;
  accelerator: string;
}

const ALLOWED_ACTIONS = new Set([
  'call.microphone.toggle',
  'call.camera.toggle',
  'call.hand.toggle',
  'call.window.float',
]);

const MODIFIERS = new Set([
  'Command',
  'CommandOrControl',
  'Control',
  'Alt',
  'Shift',
  'Super',
  'Cmd',
  'Ctrl',
  'Option',
]);

const KEY =
  /^(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Space|Tab|Backspace|Delete|Escape|Return|Enter|Home|End|PageUp|PageDown|Left|Right|Up|Down|Plus|=|-)$/;

/** Не регистрируем одиночные клавиши и аварийный выход из передачи управления. */
export function isSafeAccelerator(value: string): boolean {
  if (value.length < 3 || value.length > 64) return false;
  if (
    value === 'Control+Alt+Escape' ||
    value === 'Ctrl+Alt+Escape' ||
    value === 'Command+Alt+Escape'
  ) {
    return false;
  }
  const parts = value.split('+');
  if (parts.length < 2 || parts.length > 5) return false;
  const key = parts[parts.length - 1] ?? '';
  if (!KEY.test(key)) return false;
  return parts.slice(0, -1).every((part) => MODIFIERS.has(part));
}

export function normalizeShortcutEntries(value: unknown): ShortcutSyncEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: ShortcutSyncEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as { actionId?: unknown; accelerator?: unknown };
    if (typeof record.actionId !== 'string' || typeof record.accelerator !== 'string') continue;
    if (!ALLOWED_ACTIONS.has(record.actionId)) continue;
    if (!isSafeAccelerator(record.accelerator)) continue;
    entries.push({ actionId: record.actionId, accelerator: record.accelerator });
    if (entries.length >= 8) break;
  }
  return entries;
}
