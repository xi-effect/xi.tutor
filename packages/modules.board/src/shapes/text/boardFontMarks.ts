/**
 * @fileoverview Гарнитура текста фигуры. Хранится меткой textFont на текстовых
 * узлах richText; без метки текст рисуется шрифтом фигуры (шрифт доски).
 */

import { BOARD_FONT, TEXT_FONT_MARK, boardFontById, isBoardTypingFontId } from './boardFonts';
import type { DrRichTextWithNodesT, MarkT, RichNodeT } from './types';

const isFontMark = (mark: MarkT): boolean => mark.type === TEXT_FONT_MARK;

const fontIdFromMark = (mark: MarkT): string | null => {
  const font = mark.attrs?.font;
  return typeof font === 'string' && isBoardTypingFontId(font) ? font : null;
};

/** Шрифт текстового узла: без метки или с неизвестной гарнитурой — шрифт доски. */
export const readNodeBoardFont = (node: RichNodeT): string => {
  const mark = node.marks?.find(isFontMark);
  return (mark && fontIdFromMark(mark)) || BOARD_FONT;
};

const visitTextNodes = (richTexts: DrRichTextWithNodesT[], visit: (node: RichNodeT) => void) => {
  const walk = (node: RichNodeT) => {
    if (node.type === 'text') visit(node);
    node.content?.forEach(walk);
  };

  richTexts.forEach(walk);
};

/**
 * Общий шрифт всех текстовых узлов выделения.
 * Пустое выделение — шрифт доски; разные гарнитуры дают null.
 */
export const readCommonBoardFont = (richTexts: DrRichTextWithNodesT[]): string | null => {
  let common: string | null = null;
  let visited = false;

  visitTextNodes(richTexts, (node) => {
    const font = readNodeBoardFont(node);
    if (!visited) {
      common = font;
      visited = true;
      return;
    }
    if (common !== font) common = null;
  });

  return visited ? common : BOARD_FONT;
};

/** Ставит шрифт на все текстовые узлы, заменяя существующие метки textFont. */
export const applyBoardFont = (
  richTexts: DrRichTextWithNodesT[],
  fontId: string,
): DrRichTextWithNodesT[] => {
  const clone = structuredClone(richTexts);
  const mark: MarkT | null = !boardFontById(fontId)
    ? null
    : { type: TEXT_FONT_MARK, attrs: { font: fontId } };

  visitTextNodes(clone, (node) => {
    const marks = node.marks?.filter((item) => !isFontMark(item)) ?? [];
    if (mark) marks.push(mark);

    if (marks.length > 0) node.marks = marks;
    else delete node.marks;
  });

  return clone;
};
