import { app, globalShortcut, webContents, type WebContents } from 'electron';
import { EVENTS } from '../shared/channels';
import { sendToRenderer } from './send';
import { normalizeShortcutEntries, type ShortcutSyncEntry } from './shortcuts-plan';

export type { ShortcutSyncEntry } from './shortcuts-plan';
export { isSafeAccelerator } from './shortcuts-plan';

const desired = new Map<number, ShortcutSyncEntry[]>();
const registered = new Map<string, string>();
let ownerId: number | null = null;
let quitHook = false;

export interface ShortcutSyncResult {
  entries: Array<ShortcutSyncEntry & { ok: boolean }>;
}

function normalize(value: unknown): ShortcutSyncEntry[] {
  return normalizeShortcutEntries(value);
}

function fire(actionId: string): void {
  if (ownerId === null) return;
  const contents = webContents.fromId(ownerId);
  if (!contents || contents.isDestroyed()) return;
  sendToRenderer(contents, EVENTS.shortcutFired, actionId);
}

function apply(preferredId: number): Set<string> {
  const withEntries = [...desired.entries()].filter(([, entries]) => entries.length > 0);
  const preferred = withEntries.find(([id]) => id === preferredId);
  const chosen = preferred ?? withEntries[0];
  ownerId = chosen?.[0] ?? null;
  const next = new Map<string, string>();
  for (const entry of chosen?.[1] ?? []) {
    if (!next.has(entry.accelerator)) next.set(entry.accelerator, entry.actionId);
  }

  for (const accelerator of registered.keys()) {
    if (next.has(accelerator)) continue;
    globalShortcut.unregister(accelerator);
    registered.delete(accelerator);
  }

  const ok = new Set<string>();
  for (const [accelerator, actionId] of next) {
    if (registered.get(accelerator) === actionId) {
      ok.add(accelerator);
      continue;
    }
    if (registered.has(accelerator)) {
      globalShortcut.unregister(accelerator);
      registered.delete(accelerator);
    }
    let registeredOk = false;
    try {
      registeredOk = globalShortcut.register(accelerator, () => fire(actionId));
    } catch (error) {
      console.warn('[xi.electron] global shortcut was not registered', error);
      registeredOk = false;
    }
    if (registeredOk) {
      registered.set(accelerator, actionId);
      ok.add(accelerator);
    }
  }
  return ok;
}

export function syncGlobalShortcuts(sender: WebContents, input: unknown): ShortcutSyncResult {
  if (!quitHook) {
    quitHook = true;
    app.on('will-quit', () => {
      for (const accelerator of registered.keys()) globalShortcut.unregister(accelerator);
      registered.clear();
      desired.clear();
    });
  }
  const entries = normalize(input);
  desired.set(sender.id, entries);
  sender.once('destroyed', () => {
    if (!desired.has(sender.id)) return;
    desired.delete(sender.id);
    apply(sender.id);
  });
  const ok = apply(sender.id);
  const owns = ownerId === sender.id;
  return {
    entries: entries.map((entry) => ({
      ...entry,
      ok: owns && ok.has(entry.accelerator),
    })),
  };
}

export function clearGlobalShortcuts(senderId: number): void {
  desired.delete(senderId);
  apply(senderId);
}
