import { describe, expect, it } from 'vitest';
import { BOARD_FONT, TEXT_FONT_MARK } from '../boardFonts';
import { applyBoardFont, readCommonBoardFont, readNodeBoardFont } from '../boardFontMarks';
import type { DrRichTextWithNodesT } from '../types';

const richText = (marks?: Array<{ type: string; attrs?: Record<string, string | null> }>) =>
  ({
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Пример', marks }],
      },
    ],
  }) as unknown as DrRichTextWithNodesT;

const fontMark = (font: string) => ({ type: TEXT_FONT_MARK, attrs: { font } });

describe('readNodeBoardFont', () => {
  it('без метки возвращает шрифт доски', () => {
    expect(readNodeBoardFont(richText().content[0]!.content![0]!)).toBe(BOARD_FONT);
  });

  it('читает гарнитуру из метки и отбрасывает неизвестные', () => {
    expect(readNodeBoardFont(richText([fontMark('arial')]).content[0]!.content![0]!)).toBe('arial');
    expect(
      readNodeBoardFont(
        richText([{ type: TEXT_FONT_MARK, attrs: { font: 'unknown' } }]).content[0]!.content![0]!,
      ),
    ).toBe(BOARD_FONT);
  });
});

describe('readCommonBoardFont', () => {
  it('возвращает общий шрифт и null при смешанных гарнитурах', () => {
    expect(
      readCommonBoardFont([richText([fontMark('arial')]), richText([fontMark('arial')])]),
    ).toBe('arial');
    expect(
      readCommonBoardFont([richText([fontMark('arial')]), richText([fontMark('times')])]),
    ).toBeNull();
  });

  it('пустое выделение — шрифт доски', () => {
    expect(readCommonBoardFont([])).toBe(BOARD_FONT);
    expect(readCommonBoardFont([richText()])).toBe(BOARD_FONT);
  });
});

describe('applyBoardFont', () => {
  it('заменяет существующую метку и сохраняет прочие форматирования', () => {
    const source = [richText([fontMark('arial'), { type: 'bold' }])];

    const [result] = applyBoardFont(source, 'times');
    const marks = result!.content[0]!.content![0]!.marks;

    expect(marks).toEqual([{ type: 'bold' }, fontMark('times')]);
    // Исходные данные не мутируются
    expect(source[0]!.content[0]!.content![0]!.marks).toEqual([
      fontMark('arial'),
      { type: 'bold' },
    ]);
  });

  it('шрифт доски снимает метку с всех узлов', () => {
    const source = [richText([fontMark('arial'), { type: 'italic' }])];

    const [result] = applyBoardFont(source, BOARD_FONT);
    const marks = result!.content[0]!.content![0]!.marks;

    expect(marks).toEqual([{ type: 'italic' }]);
  });

  it('ставит метку на узлы без форматирования', () => {
    const [result] = applyBoardFont([richText()], 'courier');

    expect(result!.content[0]!.content![0]!.marks).toEqual([fontMark('courier')]);
  });
});
