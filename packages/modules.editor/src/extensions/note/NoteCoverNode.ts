import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { NOTE_COVER_NODE } from '../../note/types';
import { NoteCoverNodeView } from './NoteCoverNodeView';

export const NoteCoverNode = Node.create({
  name: NOTE_COVER_NODE,
  group: 'block',
  atom: true,
  draggable: false,
  selectable: false,
  isolating: true,

  addAttributes() {
    return {
      kind: { default: 'gradient' },
      coverId: { default: '' },
      url: { default: '' },
      position: { default: 50 },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="note-cover"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'note-cover' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(NoteCoverNodeView, {
      stopEvent: ({ event }) => {
        if (event.type.startsWith('drag') || event.type === 'drop') return false;
        return !!(event.target as HTMLElement)?.closest?.('[data-editor-ignore]');
      },
    });
  },
});
