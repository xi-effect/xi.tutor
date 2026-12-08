import { ReactNode } from 'react';
import { DrRichText, Editor } from '@ibodr/draw';
import { TEXT_FONT_MARK } from './boardFonts';

export type MarkFormatT =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'underline'
  | 'highlight'
  | 'link'
  | 'bulletList'
  | 'superscript'
  | 'subscript';

export type ActiveFormatesMapT = Record<MarkFormatT, boolean>;

export type MarkT = {
  // textFont — гарнитура текста, а не переключатель форматирования (см. boardFontMarks).
  type: MarkFormatT | typeof TEXT_FONT_MARK;
  attrs?: Record<string, string | null>;
};

export type RichNodeT = {
  type: string;
  text?: string;
  attrs?: Record<string, string>;
  content?: RichNodeT[];
  marks?: MarkT[];
};

export type DrRichTextWithNodesT = Omit<DrRichText, 'content'> & {
  content: RichNodeT[];
};

export type MarkFormatesElementsT = {
  type: MarkFormatT;
  title: string;
  icon: ReactNode;
};

// Временное решение. Правильный тип для extensions @tiptap нужно задекларировать в @ibodr
export type ChainedCommandsFallbackT = {
  setLink?: ({ href }: { href: string }) => { run: () => void };
  unsetLink?: () => { run: () => void };
  toggleBulletList?: () => { run: () => void };
  toggleBold?: () => { run: () => void };
  toggleItalic?: () => { run: () => void };
  toggleStrike?: () => { run: () => void };
  toggleUnderline?: () => { run: () => void };
  toggleHighlight?: () => { run: () => void };
  toggleSuperscript?: () => { run: () => void };
  toggleSubscript?: () => { run: () => void };
  insertInlineMath?: (options: { latex: string }) => { run: () => void };
};

export type ShapeWithRichTextT = {
  props: { richText: DrRichTextWithNodesT };
} & ReturnType<Editor['getSelectedShapes']>[number];

export type ShapeTypesWithRichTextT = 'xi-geo' | 'note' | 'arrow' | 'text';
