import type { DrShapeId, Editor } from '@ibodr/draw';
import * as DrawSdk from '@ibodr/draw';

type CompleteCreatedShape = (editor: Editor, shapeId?: DrShapeId | null) => void;

function completeCreatedShapeFallback(editor: Editor, shapeId?: DrShapeId | null): void {
  if (shapeId && editor.getShape(shapeId)) {
    editor.setSelectedShapes([shapeId]);
  }

  if (typeof editor.getIsReadonly === 'function' && editor.getIsReadonly()) {
    editor.setCurrentTool('select');
    return;
  }

  const currentToolId = editor.getCurrentToolId();
  const rootToolId = currentToolId.split('.')[0] ?? currentToolId;
  const tool =
    typeof editor.getStateDescendant === 'function'
      ? editor.getStateDescendant(rootToolId)
      : undefined;
  const canStay =
    Boolean(tool?.isLockable) && editor.getInstanceState().isToolLocked && rootToolId !== 'select';

  if (canStay) {
    const idleId = tool?.initial ? `${rootToolId}.${tool.initial}` : rootToolId;
    editor.setCurrentTool(idleId);
    return;
  }

  editor.setCurrentTool('select');
}

/**
 * Завершает создание фигуры через helper ibodr.
 * Временный fallback повторяет тот же алгоритм, пока xi.tutor резолвит
 * опубликованный пакет без этого экспорта. После обновления зависимости
 * fallback можно удалить.
 */
export function completeCreatedShape(editor: Editor, shapeId?: DrShapeId | null): void {
  const fromSdk = (DrawSdk as { completeCreatedShape?: CompleteCreatedShape }).completeCreatedShape;
  if (typeof fromSdk === 'function') {
    fromSdk(editor, shapeId);
    return;
  }
  completeCreatedShapeFallback(editor, shapeId);
}

export { completeCreatedShapeFallback };
