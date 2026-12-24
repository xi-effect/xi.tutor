import { getShortcutSettings } from 'modules.shortcuts';
import type { DrawShortcutController } from './drawShortcutContract';

/**
 * Идентификаторы tldraw, которые в sovlium выполняет общий реестр.
 * Жесты (пробел, запятая, Shift при рисовании) сюда не входят.
 */
export const OWNED_DRAW_SHORTCUTS = new Set([
  'select',
  'hand',
  'draw',
  'text',
  'arrow',
  'line',
  'note',
  'highlight',
  'eraser',
  'laser',
  'frame',
  'select-geo-tool',
  'undo',
  'redo',
  'select-all',
  'delete',
  'duplicate',
  'group',
  'ungroup',
  'toggle-lock',
  'toggle-tool-lock',
  'zoom-in',
  'zoom-out',
  'zoom-to-100',
  'zoom-to-fit',
]);

export function createDrawShortcutController(instanceId: string): DrawShortcutController {
  return {
    instanceId,
    owns: (id) => {
      // Выключенный реестр не выполняет команды. Delete при этом остаётся
      // у редактора: иначе клавиша на Mac (Backspace) и Del перестают стирать фигуры.
      if (id === 'delete' && !getShortcutSettings().enabled) return false;
      return OWNED_DRAW_SHORTCUTS.has(id);
    },
  };
}
