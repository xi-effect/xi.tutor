import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Y from 'yjs';
import { useEditor, type Editor } from '@tiptap/react';
import type { Extensions, JSONContent } from '@tiptap/core';
import { Mathematics } from '@tiptap/extension-mathematics';
import i18n from 'i18next';
import { getExtensions } from '../config/editorConfig';
import { localEditorProps } from '../config/editorProps';
import { createEditorFileDropProps } from '../utils/editorFileDrop';
import { generateUserColor } from '../utils/userColor';
import type { UseCollaborativeTiptapReturn } from './useYjsStore';
import type { EditorCommentMessage, EditorCommentThread } from '../comments/commentRecords';

type UseLocalEditorStoreArgs = {
  instanceId: string;
  content: JSONContent;
  editable?: boolean;
  placeholder?: string;
  onChange?: (value: JSONContent) => void;
  extensions?: Extensions;
};

const LOCAL_USER = {
  name: i18n.t('status.participant', { ns: 'editor' }),
  color: generateUserColor('local-editor'),
};

export function useLocalEditorStore({
  instanceId,
  content,
  editable = true,
  placeholder,
  onChange,
  extensions: extraEditorExtensions,
}: UseLocalEditorStoreArgs): UseCollaborativeTiptapReturn {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const tokenRef = useRef('');
  const seededRef = useRef(false);

  const [{ ydoc }] = useState(() => ({ ydoc: new Y.Doc() }));
  const audioSyncMap = ydoc.getMap<number>('audioSync');
  const commentReadsMap = ydoc.getMap<number>('commentReads');
  const commentThreadsMap = ydoc.getMap<EditorCommentThread>('commentThreads');
  const commentMessagesMap = ydoc.getMap<EditorCommentMessage>('commentMessages');

  const extraExtensions = useMemo(
    () => [
      Mathematics.configure({
        katexOptions: { throwOnError: false, output: 'html' },
      }),
    ],
    [],
  );

  const extensions = useMemo(() => {
    const base = getExtensions(undefined, ydoc, LOCAL_USER, { placeholder });
    return [...base, ...extraExtensions, ...(extraEditorExtensions ?? [])];
  }, [extraEditorExtensions, extraExtensions, placeholder, ydoc]);

  const editorRef = useRef<Editor | null>(null);
  const fileDropProps = useMemo(
    () =>
      createEditorFileDropProps({
        getEditor: () => editorRef.current,
        getToken: () => tokenRef.current,
      }),
    [],
  );

  const editor = useEditor(
    {
      extensions,
      editable: true,
      editorProps: {
        ...localEditorProps,
        ...fileDropProps,
      },
    },
    [extensions, fileDropProps],
  );

  editorRef.current = editor ?? null;

  // setEditable меняет только экземпляр TipTap и сам по себе не вызывает ре-рендер.
  // Без этого isReadOnly остаётся true после предпросмотра, и BlockMenu снимает плюс.
  const [editorEditable, setEditorEditable] = useState(editable);

  useEffect(() => {
    if (!editor || editor.isDestroyed || seededRef.current) {
      return;
    }
    seededRef.current = true;
    editor.commands.setContent(content, { emitUpdate: false });
  }, [content, editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }
    if (editor.isEditable !== editable) {
      editor.setEditable(editable);
    }
    setEditorEditable(editor.isEditable);
  }, [editable, editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }

    const handleUpdate = () => {
      onChangeRef.current?.(editor.getJSON());
    };

    editor.on('update', handleUpdate);
    return () => {
      editor.off('update', handleUpdate);
    };
  }, [editor]);

  useEffect(() => {
    return () => {
      ydoc.destroy();
    };
  }, [ydoc]);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      setCanUndo(false);
      setCanRedo(false);
      return;
    }

    const syncHistory = () => {
      setCanUndo(editor.can().undo());
      setCanRedo(editor.can().redo());
    };

    syncHistory();
    editor.on('transaction', syncHistory);
    return () => {
      editor.off('transaction', syncHistory);
    };
  }, [editor]);

  const undo = useCallback(() => {
    if (!editor || editor.isDestroyed || !editor.isEditable) return;
    editor.commands.undo();
  }, [editor]);

  const redo = useCallback(() => {
    if (!editor || editor.isDestroyed || !editor.isEditable) return;
    editor.commands.redo();
  }, [editor]);

  const storageItem = useMemo(
    () => ({
      ydoc_id: instanceId,
      content_token: '',
    }),
    [instanceId],
  );

  return useMemo(
    () => ({
      editor: editor ?? null,
      undo,
      redo,
      canUndo,
      canRedo,
      isReadOnly: !editable || !editorEditable || (editor ? !editor.isEditable : false),
      isSynced: Boolean(editor),
      hasSyncError: false,
      storageToken: '',
      storageItem,
      audioSyncMap,
      commentReadsMap,
      commentMessagesMap,
      commentThreadsMap,
    }),
    [
      audioSyncMap,
      canRedo,
      canUndo,
      commentMessagesMap,
      commentReadsMap,
      commentThreadsMap,
      editable,
      editor,
      editorEditable,
      redo,
      storageItem,
      undo,
    ],
  );
}
