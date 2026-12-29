import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { ensureNoteDocumentStructure } from '../../note/documentStructure';

export const NoteDocumentGuard = Extension.create({
  name: 'noteDocumentGuard',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (_transactions, _oldState, newState) =>
          ensureNoteDocumentStructure(newState.tr, newState.schema),
      }),
    ];
  },
});
