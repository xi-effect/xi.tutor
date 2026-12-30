import type { Editor } from '@ibodr/draw';
import { getRootToolId, isShapeGroupTool, toolSupportsRepeat } from './toolPolicies';

const lastShapeToolByEditor = new WeakMap<Editor, string>();

export function rememberShapeGroupTool(editor: Editor, toolId: string): void {
  if (isShapeGroupTool(toolId)) lastShapeToolByEditor.set(editor, getRootToolId(toolId));
}

export function getLastShapeGroupTool(editor: Editor): string {
  return lastShapeToolByEditor.get(editor) ?? 'xi-geo';
}

export type SelectBoardToolOptions = {
  repeat?: boolean;
};

/** Выбирает инструмент и задаёт однократный или многократный режим. */
export function selectBoardTool(
  editor: Editor,
  toolId: string,
  options: SelectBoardToolOptions = {},
): void {
  const root = getRootToolId(toolId);
  const repeat = Boolean(options.repeat) && toolSupportsRepeat(root);
  rememberShapeGroupTool(editor, root);
  editor.setCurrentTool(root);
  editor.updateInstanceState({ isToolLocked: repeat });
}

export function setBoardToolRepeat(editor: Editor, repeat: boolean): void {
  const toolId = editor.getCurrentToolId();
  editor.updateInstanceState({
    isToolLocked: Boolean(repeat) && toolSupportsRepeat(toolId),
  });
}

export function unlockBoardTool(editor: Editor): void {
  if (typeof editor.getInstanceState !== 'function') return;
  if (!editor.getInstanceState().isToolLocked) return;
  editor.updateInstanceState({ isToolLocked: false });
}

/**
 * Если активный инструмент больше не поддерживает многократное создание,
 * снимаем внутренний флаг. Источник истины остаётся у редактора.
 */
const TRANSIENT_SELECT_PATHS = [
  'select.dragging_handle',
  'select.resizing',
  'select.translating',
  'select.editing_shape',
  'select.pointing_shape',
  'select.pointing_handle',
  'select.pointing_connection_point',
  'select.dragging_connection_point',
  'select.choosing_connected_shape',
];

export function syncBoardToolLock(editor: Editor): void {
  if (editor.isDisposed) return;
  if (!editor.getInstanceState().isToolLocked) return;
  if (toolSupportsRepeat(editor.getCurrentToolId())) return;
  if (typeof editor.isInAny === 'function' && editor.isInAny(...TRANSIENT_SELECT_PATHS)) {
    return;
  }
  editor.updateInstanceState({ isToolLocked: false });
}

export function isBoardToolRepeating(editor: Editor): boolean {
  return editor.getInstanceState().isToolLocked && toolSupportsRepeat(editor.getCurrentToolId());
}
