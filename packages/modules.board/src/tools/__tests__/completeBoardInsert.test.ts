import { describe, expect, it, vi } from 'vitest';
import type { Editor } from '@ibodr/draw';
import {
  beginBoardInsert,
  completeBoardInsert,
  restoreToolAfterInsertCancel,
} from '../completeBoardInsert';

function createEditor(toolId = 'draw') {
  const state = {
    toolId,
    locked: false,
    selected: [] as string[],
    shapes: new Set<string>(['shape:img', 'shape:other']),
  };
  const editor = {
    isDisposed: false,
    getCurrentToolId: () => state.toolId,
    getInstanceState: () => ({ isToolLocked: state.locked }),
    getSelectedShapeIds: () => state.selected,
    getShape: (id: string) => (state.shapes.has(id) ? { id } : undefined),
    setSelectedShapes: vi.fn((ids: string[]) => {
      state.selected = ids;
    }),
    setCurrentTool: vi.fn((id: string) => {
      state.toolId = id;
    }),
    updateInstanceState: vi.fn((partial: { isToolLocked?: boolean }) => {
      if (partial.isToolLocked != null) state.locked = partial.isToolLocked;
    }),
  };
  return { editor: editor as unknown as Editor, state, spies: editor };
}

describe('completeBoardInsert', () => {
  it('не переключает инструмент, если пользователь уже рисует карандашом', () => {
    const { editor, state, spies } = createEditor('select');
    const opId = beginBoardInsert(editor);
    state.toolId = 'draw';
    completeBoardInsert(editor, 'shape:img' as never, opId);
    expect(spies.setCurrentTool).not.toHaveBeenCalled();
    expect(spies.setSelectedShapes).not.toHaveBeenCalled();
  });

  it('не перехватывает выделение другого объекта', () => {
    const { editor, state, spies } = createEditor('select');
    const opId = beginBoardInsert(editor);
    state.selected = ['shape:other'];
    completeBoardInsert(editor, 'shape:img' as never, opId);
    expect(spies.setSelectedShapes).not.toHaveBeenCalled();
  });

  it('игнорирует завершение старой операции после новой', () => {
    const { editor, spies } = createEditor('select');
    const first = beginBoardInsert(editor);
    beginBoardInsert(editor);
    completeBoardInsert(editor, 'shape:img' as never, first);
    expect(spies.setCurrentTool).not.toHaveBeenCalled();
  });

  it('не восстанавливает инструмент после явной смены пользователем', () => {
    const { editor, state, spies } = createEditor('draw');
    const opId = beginBoardInsert(editor);
    state.toolId = 'eraser';
    restoreToolAfterInsertCancel(editor, opId);
    expect(spies.setCurrentTool).not.toHaveBeenCalled();
  });
});
