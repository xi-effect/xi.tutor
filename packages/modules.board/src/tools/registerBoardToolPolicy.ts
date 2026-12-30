import type { Editor } from '@ibodr/draw';
import { clearBoardInsertSessions } from './completeBoardInsert';
import { syncBoardToolLock, unlockBoardTool } from './selectBoardTool';

/** Подключает продуктовую политику к экземпляру редактора. */
export function registerBoardToolPolicy(editor: Editor): () => void {
  unlockBoardTool(editor);

  const stopListening = editor.store.listen(
    () => {
      syncBoardToolLock(editor);
    },
    { scope: 'session' },
  );

  const onBlur = () => {
    if (editor.isDisposed) return;
    if (editor.inputs.getIsPointing() || editor.inputs.getIsDragging()) {
      editor.interrupt();
    }
  };
  window.addEventListener('blur', onBlur);

  return () => {
    stopListening();
    window.removeEventListener('blur', onBlur);
    clearBoardInsertSessions(editor);
    if (!editor.isDisposed) unlockBoardTool(editor);
  };
}
