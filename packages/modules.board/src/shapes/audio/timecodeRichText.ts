import { renderHtmlFromRichTextWithExtensions, type DrRichText } from '@ibodr/draw';
import { toRichText } from '@ibodr/schema';
import type { Editor, JSONContent } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';

/**
 * Схема заметки таймкода: только марки тулбара и маркированный список.
 * Заголовки, ссылки и code не входят, чтобы вставка из буфера не попадала в Y.Doc.
 */
const timecodeStarterKit = StarterKit.configure({
  blockquote: false,
  code: false,
  codeBlock: false,
  heading: false,
  horizontalRule: false,
  link: false,
  orderedList: false,
  trailingNode: {
    notAfter: ['paragraph', 'bulletList', 'listItem'],
  },
});

export const timecodeRichTextExtensions = [timecodeStarterKit];

export type TimecodeMark = 'bold' | 'italic' | 'strike' | 'underline' | 'bulletList';

/** Прежний лимит textarea, чтобы вставка не раздувала запись фигуры в Y.Doc. */
export const TIMECODE_LABEL_MAX_LENGTH = 150;

export function timecodeLabelFits(
  textContentLength: number,
  replaced: number,
  insert: string,
): boolean {
  return textContentLength - replaced + insert.length <= TIMECODE_LABEL_MAX_LENGTH;
}

export const TIMECODE_MARKS: TimecodeMark[] = [
  'bold',
  'italic',
  'strike',
  'underline',
  'bulletList',
];

type RichNode = {
  type?: string;
  text?: string;
  content?: RichNode[];
};

export function emptyTimecodeLabel(): DrRichText {
  return toRichText('');
}

export function isTimecodeRichText(value: unknown): value is DrRichText {
  if (typeof value !== 'object' || value === null) return false;
  const doc = value as DrRichText;
  return doc.type === 'doc' && Array.isArray(doc.content);
}

/** Строка из старых досок и битый JSON приводятся к документу, который принимает ProseMirror. */
export function coerceTimecodeLabel(value: unknown): DrRichText {
  if (typeof value === 'string') return toRichText(value);
  if (isTimecodeRichText(value)) return value;
  return emptyTimecodeLabel();
}

export function timecodeRichTextEquals(left: DrRichText, right: DrRichText): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function plainTextFromTimecodeLabel(doc: DrRichText): string {
  const parts: string[] = [];

  const walk = (node: RichNode) => {
    if (node.type === 'text' && typeof node.text === 'string') parts.push(node.text);
    node.content?.forEach(walk);
  };

  walk(doc as RichNode);
  return parts.join('');
}

export function isEmptyTimecodeLabel(doc: DrRichText): boolean {
  return plainTextFromTimecodeLabel(doc).trim() === '';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function timecodeEditorContent(doc: DrRichText): JSONContent {
  return doc as JSONContent;
}

/** HTML только из сериализатора схемы. При битом документе остаётся экранированный plaintext. */
export function renderTimecodeHtml(doc: DrRichText): string {
  try {
    return renderHtmlFromRichTextWithExtensions(doc, timecodeRichTextExtensions);
  } catch {
    return escapeHtml(plainTextFromTimecodeLabel(doc));
  }
}

export function toggleTimecodeMark(editor: Editor, mark: TimecodeMark): boolean {
  const chain = editor.chain().focus();

  switch (mark) {
    case 'bold':
      return chain.toggleBold().run();
    case 'italic':
      return chain.toggleItalic().run();
    case 'strike':
      return chain.toggleStrike().run();
    case 'underline':
      return chain.toggleUnderline().run();
    case 'bulletList':
      return chain.toggleBulletList().run();
    default:
      return false;
  }
}

export function readTimecodeMarks(editor: Editor): Record<TimecodeMark, boolean> {
  return {
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    strike: editor.isActive('strike'),
    underline: editor.isActive('underline'),
    bulletList: editor.isActive('bulletList'),
  };
}

export function timecodeLabelJson(editor: Editor): DrRichText {
  return editor.getJSON() as DrRichText;
}

/**
 * Меняет заметку одного таймкода в актуальном массиве.
 * Возвращает null, если документ этого id уже совпадает.
 */
export function replaceTimecodeLabel<T extends { id: string; label: unknown }>(
  timecodes: readonly T[],
  id: string,
  label: DrRichText,
): T[] | null {
  let changed = false;

  const next = timecodes.map((timecode) => {
    if (timecode.id !== id) return timecode;
    if (isTimecodeRichText(timecode.label) && timecodeRichTextEquals(timecode.label, label)) {
      return timecode;
    }
    changed = true;
    return { ...timecode, label };
  });

  return changed ? next : null;
}
