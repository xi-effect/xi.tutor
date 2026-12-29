import type { Editor } from '@tiptap/core';
import { coverFromNodeAttrs, coverToNodeAttrs } from '../note/coverAttrs';
import { findNoteCover } from '../note/documentStructure';
import { NOTE_COVER_NODE, type NoteCover } from '../note/types';

export const getEditorCover = (editor: Editor | null): NoteCover | null => {
  if (!editor) return null;
  const found = findNoteCover(editor.state.doc);
  return found ? coverFromNodeAttrs(found.node.attrs) : null;
};

export const setEditorCover = (editor: Editor, cover: NoteCover) => {
  const found = findNoteCover(editor.state.doc);
  const attrs = coverToNodeAttrs(cover);

  if (found) {
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(found.pos, undefined, {
        ...found.node.attrs,
        ...attrs,
      }),
    );
    return;
  }

  editor
    .chain()
    .insertContentAt(0, {
      type: NOTE_COVER_NODE,
      attrs,
    })
    .run();
};

export const removeEditorCover = (editor: Editor) => {
  const found = findNoteCover(editor.state.doc);
  if (!found) return;

  editor.view.dispatch(editor.state.tr.delete(found.pos, found.pos + found.node.nodeSize));
};
