import { describe, expect, it } from 'vitest';
import { shortcutActions } from 'modules.shortcuts';
import { OWNED_DRAW_SHORTCUTS } from '../ownedDrawShortcuts';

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
});
