import type { Editor, JSONContent } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';

export type PromptBlockKind =
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'bulletList'
  | 'orderedList'
  | 'blockquote'
  | 'codeBlock';

export function blockContent(kind: PromptBlockKind): JSONContent {
  if (kind.startsWith('heading'))
    return { type: 'heading', attrs: { level: Number(kind.slice(-1)) } };
  if (kind === 'bulletList' || kind === 'orderedList')
    return { type: kind, content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] };
  if (kind === 'blockquote') return { type: kind, content: [{ type: 'paragraph' }] };
  return { type: kind };
}

// Adding after a selected atom must never replace it or erase a text selection.
export function insertBlock(editor: Editor, content: JSONContent) {
  if (!editor.isEditable) return;
  const { selection, doc } = editor.state;
  const pos =
    selection instanceof NodeSelection
      ? selection.to
      : selection.$from.depth > 0
        ? selection.$from.after(1)
        : selection.to;
  editor.chain().focus().insertContentAt(Math.min(pos, doc.content.size), content).run();
}
