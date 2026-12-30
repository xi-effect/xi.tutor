import { describe, expect, it, vi } from 'vitest';
import type { Editor } from '@ibodr/draw';
import { completeCreatedShapeFallback } from '../completeCreatedShape';

function createEditor(options: {
  locked: boolean;
  toolId: string;
  lockable?: boolean;
  initial?: string;
  readonly?: boolean;
}) {
  const editor = {
    getShape: vi.fn().mockReturnValue({ id: 'shape:1' }),
    setSelectedShapes: vi.fn(),
    getCurrentToolId: () => options.toolId,
    getInstanceState: () => ({ isToolLocked: options.locked }),
    getIsReadonly: () => Boolean(options.readonly),
    getStateDescendant: () => ({
      isLockable: options.lockable ?? true,
      initial: options.initial,
    }),
    setCurrentTool: vi.fn(),
  };
  return editor as unknown as Editor & typeof editor;
}

describe('completeCreatedShape fallback', () => {
  it('возвращает select и сохраняет выделение созданной фигуры', () => {
    const editor = createEditor({ locked: false, toolId: 'xi-geo' });
    completeCreatedShapeFallback(editor, 'shape:1' as never);
    expect(editor.setSelectedShapes).toHaveBeenCalledWith(['shape:1']);
    expect(editor.setCurrentTool).toHaveBeenCalledWith('select');
  });

  it('оставляет lockable-инструмент активным в многократном режиме', () => {
    const editor = createEditor({ locked: true, toolId: 'xi-geo', initial: 'idle' });
    completeCreatedShapeFallback(editor, 'shape:1' as never);
    expect(editor.setCurrentTool).toHaveBeenCalledWith('xi-geo.idle');
  });

  it('не остаётся на non-lockable инструменте даже при isToolLocked', () => {
    const editor = createEditor({ locked: true, toolId: 'draw', lockable: false });
    completeCreatedShapeFallback(editor);
    expect(editor.setCurrentTool).toHaveBeenCalledWith('select');
  });

  it('в readonly всегда возвращает select', () => {
    const editor = createEditor({ locked: true, toolId: 'xi-geo', readonly: true });
    completeCreatedShapeFallback(editor, 'shape:1' as never);
    expect(editor.setCurrentTool).toHaveBeenCalledWith('select');
  });
});
