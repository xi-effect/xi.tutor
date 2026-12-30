import { describe, expect, it, vi } from 'vitest';
import type { Editor } from '@ibodr/draw';
import { syncBoardToolLock } from '../selectBoardTool';

function createEditor(toolId: string, locked: boolean, inTransient = false) {
  const editor = {
    isDisposed: false,
    getCurrentToolId: () => toolId,
    getInstanceState: () => ({ isToolLocked: locked }),
    isInAny: () => inTransient,
    updateInstanceState: vi.fn(),
  };
  return editor as unknown as Editor & typeof editor;
}

describe('syncBoardToolLock', () => {
  it('сохраняет lock во время временного select-состояния создания', () => {
    const editor = createEditor('select', true, true);
    syncBoardToolLock(editor);
    expect(editor.updateInstanceState).not.toHaveBeenCalled();
  });

  it('снимает lock после явного перехода в select', () => {
    const editor = createEditor('select', true, false);
    syncBoardToolLock(editor);
    expect(editor.updateInstanceState).toHaveBeenCalledWith({ isToolLocked: false });
  });

  it('не трогает lock у инструмента с поддержкой повтора', () => {
    const editor = createEditor('xi-geo', true, false);
    syncBoardToolLock(editor);
    expect(editor.updateInstanceState).not.toHaveBeenCalled();
  });
});
