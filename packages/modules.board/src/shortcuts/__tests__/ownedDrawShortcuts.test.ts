import { afterEach, describe, expect, it } from 'vitest';
import {
  defaultShortcutSettings,
  replaceShortcutSettings,
  shortcutActions,
} from 'modules.shortcuts';
import { createBoardUiOverrides } from '../boardUiOverrides';
import { createDrawShortcutController, OWNED_DRAW_SHORTCUTS } from '../ownedDrawShortcuts';

describe('владение горячими клавишами доски', () => {
  it('покрывает действия, которые выполняет sovlium, и не забирает буфер обмена', () => {
    for (const action of shortcutActions) {
      if (action.category !== 'board' || action.executedBy === 'host' || !action.host) continue;
      expect(OWNED_DRAW_SHORTCUTS.has(action.host.id)).toBe(true);
    }
    expect(OWNED_DRAW_SHORTCUTS.has('draw')).toBe(true);
    expect(OWNED_DRAW_SHORTCUTS.has('line')).toBe(true);
    expect(OWNED_DRAW_SHORTCUTS.has('note')).toBe(true);
    expect(OWNED_DRAW_SHORTCUTS.has('highlight')).toBe(true);
    expect(OWNED_DRAW_SHORTCUTS.has('toggle-tool-lock')).toBe(true);
    expect(OWNED_DRAW_SHORTCUTS.has('select-geo-tool')).toBe(true);
    expect(OWNED_DRAW_SHORTCUTS.has('copy')).toBe(false);
  });

  afterEach(() => {
    replaceShortcutSettings(defaultShortcutSettings());
  });

  it('отдаёт Delete редактору, когда горячие клавиши выключены', () => {
    replaceShortcutSettings({ ...defaultShortcutSettings(), enabled: false });
    const controller = createDrawShortcutController('board');
    expect(controller.owns('delete')).toBe(false);
    expect(controller.owns('undo')).toBe(true);

    const overrides = createBoardUiOverrides();
    const actions = overrides.actions?.(
      null as never,
      {
        delete: { kbd: '\u232B,del' },
        undo: { kbd: 'cmd+z,ctrl+z' },
      } as never,
    );
    expect(actions?.delete?.kbd).toBe('\u232B,del');
    expect(actions?.undo?.kbd).toBe('');
  });

  it('забирает Delete, когда горячие клавиши включены', () => {
    replaceShortcutSettings(defaultShortcutSettings());
    const controller = createDrawShortcutController('board');
    expect(controller.owns('delete')).toBe(true);
  });
});
