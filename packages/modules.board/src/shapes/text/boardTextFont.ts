import { Extension, Mark, type Editor as TipTapEditor } from '@tiptap/core';
import type { Mark as ProseMark } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import {
  BOARD_FONT,
  boardFontById,
  isBoardTypingFontId,
  resolveTypingMarkIds,
  TEXT_FONT_MARK,
  type BoardTypingFontId,
} from './boardFonts';

const typingFontKey = new PluginKey('boardTypingFont');

let typingFont: BoardTypingFontId = BOARD_FONT;
const listeners = new Set<() => void>();

export function getTypingFont(): BoardTypingFontId {
  return typingFont;
}

export function subscribeTypingFont(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setTypingFont(fontId: BoardTypingFontId): void {
  if (typingFont === fontId) return;
  typingFont = fontId;
  listeners.forEach((listener) => listener());
}

function marksForTyping(state: TipTapEditor['state']): readonly ProseMark[] {
  const base = state.storedMarks ?? state.selection.$from.marks();
  const described = base.map((mark) => ({
    type: mark.type.name,
    font: typeof mark.attrs.font === 'string' ? mark.attrs.font : null,
  }));
  const next = resolveTypingMarkIds(described, typingFont);
  const result: ProseMark[] = [];
  const used = new Set<ProseMark>();
  for (const item of next) {
    if (item.type === TEXT_FONT_MARK) {
      const type = state.schema.marks[TEXT_FONT_MARK];
      if (type) result.push(type.create({ font: item.font }));
      continue;
    }
    const found = base.find((mark) => mark.type.name === item.type && !used.has(mark));
    if (!found) continue;
    used.add(found);
    result.push(found);
  }
  return result;
}

function sameMarks(left: readonly ProseMark[], right: readonly ProseMark[]): boolean {
  return left.length === right.length && left.every((mark, index) => mark.eq(right[index]!));
}

/** Ставит шрифт в метки следующего ввода и не меняет уже написанный документ. */
export function syncTypingMarks(editor: TipTapEditor | null): void {
  if (!editor || editor.isDestroyed) return;
  const next = marksForTyping(editor.state);
  const current = editor.state.storedMarks ?? editor.state.selection.$from.marks();
  if (sameMarks(current, next)) return;
  editor.view.dispatch(editor.state.tr.setStoredMarks(next).setMeta('addToHistory', false));
}

function applyFontToSelection(editor: TipTapEditor, fontId: BoardTypingFontId): boolean {
  const { from, to, empty } = editor.state.selection;
  if (empty) return false;
  const type = editor.state.schema.marks[TEXT_FONT_MARK];
  if (!type) return false;
  const mark = fontId === BOARD_FONT ? null : type.create({ font: fontId });
  let transaction = editor.state.tr.removeMark(from, to, type);
  if (mark) transaction = transaction.addMark(from, to, mark);
  transaction = transaction
    .setStoredMarks(marksForTyping(editor.state))
    .setMeta(typingFontKey, true);
  editor.view.dispatch(transaction);
  return true;
}

export function chooseTypingFont(editor: TipTapEditor | null, fontId: string): void {
  const next = isBoardTypingFontId(fontId) ? fontId : BOARD_FONT;
  setTypingFont(next);
  if (editor && applyFontToSelection(editor, next)) return;
  syncTypingMarks(editor);
}

/** Метка шрифта на фрагменте. Без метки текст рисуется шрифтом фигуры. */
export const BoardTextFont = Mark.create({
  name: TEXT_FONT_MARK,
  addAttributes() {
    return {
      font: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-board-font'),
        renderHTML: (attributes: { font?: string | null }) => {
          const font = attributes.font ? boardFontById(attributes.font) : null;
          if (!font) return {};
          return {
            'data-board-font': font.id,
            style: `font-family: ${font.family}`,
          };
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-board-font]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0];
  },
});

/** Держит выбранный шрифт текущим для нового ввода, пока его не сменят. */
export const BoardTypingFont = Extension.create({
  name: 'boardTypingFont',
  onCreate() {
    const editor = this.editor;
    queueMicrotask(() => {
      if (editor.isDestroyed || !editor.view) return;
      syncTypingMarks(editor);
    });
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: typingFontKey,
        appendTransaction(transactions, _oldState, state) {
          if (transactions.some((transaction) => transaction.getMeta(typingFontKey))) return null;
          const next = marksForTyping(state);
          const current = state.storedMarks ?? state.selection.$from.marks();
          if (sameMarks(current, next)) return null;
          return state.tr
            .setStoredMarks(next)
            .setMeta(typingFontKey, true)
            .setMeta('addToHistory', false);
        },
      }),
    ];
  },
});
