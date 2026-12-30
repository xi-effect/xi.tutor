import type { Editor } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { collectDroppedFiles } from 'common.services';
import { insertEditorAsset } from './insertEditorAsset';

type FileDropOptions = {
  getEditor: () => Editor | null;
  getToken: () => string;
};

async function waitForUploadToken(getToken: () => string, timeoutMs = 15_000) {
  if (getToken()) return getToken();
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (getToken()) return getToken();
  }
  return getToken();
}

async function ingestFiles(files: File[], getEditor: () => Editor | null, getToken: () => string) {
  const editor = getEditor();
  const currentToken = getToken();
  const token = currentToken ? await waitForUploadToken(getToken) : '';
  if (!editor || editor.isDestroyed || !editor.isEditable) return;
  if (currentToken && !token) return;

  for (const file of files) {
    try {
      await insertEditorAsset(editor, file, token);
    } catch (err) {
      console.error('[editorFileDrop] insert failed', err);
    }
  }
}

export function createEditorFileDropProps({ getEditor, getToken }: FileDropOptions) {
  return {
    handleDrop: (_view: EditorView, event: DragEvent, _slice: unknown, moved: boolean) => {
      if (moved) return false;

      const files = collectDroppedFiles(event.dataTransfer);
      if (!files.length) return false;

      event.preventDefault();
      void ingestFiles(files, getEditor, getToken);
      return true;
    },
    handlePaste: (_view: EditorView, event: ClipboardEvent) => {
      const text = event.clipboardData?.getData('text/plain')?.trim() ?? '';
      const html = event.clipboardData?.getData('text/html')?.trim() ?? '';
      // Копирование ссылки/текста со страницы часто кладёт ещё и картинку —
      // не перехватываем такую вставку, иначе URL не станет ссылкой.
      if (text || html) return false;

      const files = collectDroppedFiles(event.clipboardData);
      if (!files.length) return false;

      event.preventDefault();
      void ingestFiles(files, getEditor, getToken);
      return true;
    },
  };
}
