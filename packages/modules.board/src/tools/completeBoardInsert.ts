import type { Editor, DrShapeId } from '@ibodr/draw';
import { unlockBoardTool } from './selectBoardTool';

export type BoardInsertOpId = number;

type InsertSession = {
  id: BoardInsertOpId;
  toolId: string;
  locked: boolean;
  selectedIds: string[];
};

const sessions = new WeakMap<Editor, Map<BoardInsertOpId, InsertSession>>();
const latestOp = new WeakMap<Editor, BoardInsertOpId>();
let nextOpId = 1;

function getSessionMap(editor: Editor): Map<BoardInsertOpId, InsertSession> {
  let map = sessions.get(editor);
  if (!map) {
    map = new Map();
    sessions.set(editor, map);
  }
  return map;
}

function readSelectedIds(editor: Editor): string[] {
  if (typeof editor.getSelectedShapeIds !== 'function') return [];
  return [...editor.getSelectedShapeIds()];
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((id) => rightSet.has(id));
}

export function beginBoardInsert(editor: Editor): BoardInsertOpId {
  const id = nextOpId++;
  if (typeof editor.getCurrentToolId !== 'function') return id;
  getSessionMap(editor).set(id, {
    id,
    toolId: editor.getCurrentToolId(),
    locked: Boolean(editor.getInstanceState?.().isToolLocked),
    selectedIds: readSelectedIds(editor),
  });
  latestOp.set(editor, id);
  return id;
}

export function rememberToolForInsert(editor: Editor): BoardInsertOpId {
  return beginBoardInsert(editor);
}

function takeSession(editor: Editor, opId?: BoardInsertOpId): InsertSession | undefined {
  const map = sessions.get(editor);
  if (!map) return undefined;
  const id = opId ?? latestOp.get(editor);
  if (id == null) return undefined;
  const session = map.get(id);
  map.delete(id);
  if (latestOp.get(editor) === id) latestOp.delete(editor);
  return session;
}

export function cancelBoardInsert(editor: Editor, opId?: BoardInsertOpId): void {
  takeSession(editor, opId);
}

export function restoreToolAfterInsertCancel(editor: Editor, opId?: BoardInsertOpId): void {
  const session = takeSession(editor, opId);
  if (!session || editor.isDisposed) return;
  if (latestOp.has(editor) && latestOp.get(editor) !== session.id) return;
  const current = editor.getCurrentToolId();
  if (current !== 'select' && current !== session.toolId) return;
  editor.setCurrentTool(session.toolId);
  editor.updateInstanceState({
    isToolLocked: session.locked,
  });
}

export function completeBoardInsert(
  editor: Editor,
  shapeIds: DrShapeId | DrShapeId[],
  opId?: BoardInsertOpId | string,
): void {
  if (editor.isDisposed) return;
  const resolvedOpId = typeof opId === 'number' ? opId : undefined;
  const latestBefore = latestOp.get(editor);
  const session = takeSession(editor, resolvedOpId);
  const startedToolId = typeof opId === 'string' ? opId : session?.toolId;
  const current =
    typeof editor.getCurrentToolId === 'function' ? editor.getCurrentToolId() : 'select';
  const ids = Array.isArray(shapeIds) ? shapeIds : [shapeIds];

  const stale = Boolean(session && latestBefore != null && latestBefore !== session.id);
  const toolMovedOn = Boolean(startedToolId && current !== startedToolId && current !== 'select');
  const currentSelection = readSelectedIds(editor);
  const selectionMovedOn = Boolean(
    session &&
    currentSelection.length > 0 &&
    !sameIds(currentSelection, session.selectedIds) &&
    !currentSelection.every((id) => ids.includes(id as DrShapeId)),
  );

  if (stale || toolMovedOn || selectionMovedOn) {
    return;
  }

  const existing = ids.filter((id) => editor.getShape?.(id));
  if (existing.length > 0) editor.setSelectedShapes?.(existing);
  editor.setCurrentTool?.('select');
  unlockBoardTool(editor);
}

export function clearBoardInsertSessions(editor: Editor): void {
  sessions.delete(editor);
  latestOp.delete(editor);
}
