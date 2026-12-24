import { afterEach, expect, it, vi } from 'vitest';
import type { Editor } from '@tiptap/core';
import { observeToolbar } from '../useBoardToolbarState';

afterEach(() => vi.unstubAllGlobals());

it('публикует только последнее изменение за кадр и отписывается при закрытии редактора', () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const editor = { on: vi.fn(), off: vi.fn(), isDestroyed: false };
  let position = 0;
  const publish = vi.fn();
  const dispose = observeToolbar(editor as unknown as Editor, () => ({ position }), publish);
  const transaction = editor.on.mock.calls[0][1];
  for (let i = 0; i < 100; i++) {
    position++;
    transaction();
  }
  expect(publish).not.toHaveBeenCalled();
  expect(frames).toHaveLength(1);
  frames[0](0);
  expect(publish).toHaveBeenCalledWith({ position: 100 });
  transaction();
  frames[1](16);
  expect(publish).toHaveBeenCalledOnce();
  transaction();
  dispose();
  expect(editor.off).toHaveBeenCalledWith('transaction', transaction);
  expect(cancelAnimationFrame).toHaveBeenCalledWith(3);
});
