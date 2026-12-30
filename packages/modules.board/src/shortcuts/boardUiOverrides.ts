import type { DrUiOverrides } from '@ibodr/draw';
import {
  detectPlatform,
  expandModifiers,
  getResolvedShortcuts,
  getShortcutSettings,
} from 'modules.shortcuts';
import type { ShortcutBinding } from 'modules.shortcuts';

type KbdItem = { kbd?: string };

function tldrawToken(code: string): string | null {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Equal') return '=';
  if (code === 'Minus') return '-';
  if (code === 'Escape') return 'escape';
  if (code === 'Delete') return 'del';
  if (code === 'Backspace') return 'backspace';
  if (/^F\d+$/.test(code)) return code.toLowerCase();
  return null;
}

function formatKbd(bindings: readonly ShortcutBinding[]): string {
  const platform = detectPlatform();
  return bindings
    .map((item) => {
      const input = item.inputs[0];
      if (item.inputs.length !== 1 || input?.type !== 'keyboard') return '';
      const key = tldrawToken(input.code);
      if (!key) return '';
      const mods = expandModifiers(item.modifiers, platform);
      const parts: string[] = [];
      if (mods.meta) parts.push(platform === 'macos' ? 'cmd' : 'meta');
      if (mods.control) parts.push('ctrl');
      if (mods.alt) parts.push('alt');
      if (mods.shift) parts.push('shift');
      parts.push(key);
      return parts.join('+');
    })
    .filter(Boolean)
    .join(',');
}

function applyHost<T extends Record<string, KbdItem>>(items: T, kind: 'tool' | 'action'): T {
  const settings = getShortcutSettings();
  let next = items;
  for (const resolved of getResolvedShortcuts()) {
    const host = resolved.action.host;
    if (!host || host.kind !== kind || host.library !== 'board') continue;
    const current = next[host.id];
    if (!current) continue;
    // Пока реестр выключен, Delete обрабатывает сам редактор — ярлык не стираем.
    if (!settings.enabled && host.id === 'delete') continue;
    const kbd = settings.enabled ? formatKbd(resolved.bindings) : '';
    next = { ...next, [host.id]: { ...current, kbd } };
  }
  return next;
}

/** Синхронизирует подписи tldraw с назначенными сочетаниями и не даёт старому ярлыку жить рядом с новым. */
export function createBoardUiOverrides(): DrUiOverrides {
  return {
    actions(_editor, actions) {
      let next = actions;
      const settings = getShortcutSettings();
      const redo = next.redo;
      const redoCustom = getResolvedShortcuts().find(
        (item) => item.action.id === 'board.history.redo',
      );
      if (
        redo?.kbd &&
        settings.enabled &&
        redoCustom?.source === 'default' &&
        !redo.kbd.includes('ctrl+y')
      ) {
        next = { ...next, redo: { ...redo, kbd: `${redo.kbd},cmd+y,ctrl+y` } };
      }
      next = applyHost(next, 'action');
      const geo = next['select-geo-tool'];
      if (geo) {
        next = { ...next, 'select-geo-tool': { ...geo, kbd: '' } };
      }
      const toolLock = next['toggle-tool-lock'];
      if (toolLock) {
        next = { ...next, 'toggle-tool-lock': { ...toolLock, kbd: '' } };
      }
      return next;
    },
    tools(_editor, tools) {
      return applyHost(tools, 'tool');
    },
  };
}
