import type { Editor } from '@tiptap/core';
import { useEffect, useMemo, useState } from 'react';

// ProseMirror может послать серию транзакций прямо из MutationObserver.
// В React передаём только итоговое состояние кнопок за кадр, без документа.
export function observeToolbar<T>(
  editor: Editor,
  read: (editor: Editor) => T,
  publish: (state: T) => void,
) {
  let frame: number | undefined;
  let previous: string | undefined;
  const refresh = () => {
    if (frame !== undefined || editor.isDestroyed) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (editor.isDestroyed) return;
      const snapshot = read(editor);
      const key = JSON.stringify(snapshot);
      if (key === previous) return;
      previous = key;
      publish(snapshot);
    });
  };
  editor.on('transaction', refresh);
  refresh();
  return () => {
    editor.off('transaction', refresh);
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}

export function useBoardToolbarState<T>(editor: Editor | null, read: (editor: Editor) => T) {
  // Снимок не должен удерживать весь закрытый редактор и его документ.
  const key = useMemo(() => (editor ? Symbol('toolbar') : null), [editor]);
  const [snapshot, setSnapshot] = useState<{ key: symbol | null; value: T } | null>(null);
  useEffect(() => {
    if (!editor) return;
    return observeToolbar(editor, read, (value) => setSnapshot({ key, value }));
  }, [editor, read, key]);
  if (!editor || editor.isDestroyed) return null;
  return snapshot?.key === key ? snapshot.value : read(editor);
}
