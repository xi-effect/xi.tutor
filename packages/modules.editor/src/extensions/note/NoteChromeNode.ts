import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { NOTE_CHROME_NODE } from '../../note/types';
import { NoteChromeNodeView } from './NoteChromeNodeView';

export const NoteChromeNode = Node.create({
  name: NOTE_CHROME_NODE,
  group: 'block',
  atom: true,
  draggable: false,
  selectable: false,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-type="note-chrome"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'note-chrome' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(NoteChromeNodeView, {
      stopEvent: ({ event }) => {
        if (event.type.startsWith('drag') || event.type === 'drop') return false;
        return true;
      },
    });
  },
});
