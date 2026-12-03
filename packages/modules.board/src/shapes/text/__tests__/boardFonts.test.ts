import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BOARD_FONT, BOARD_FONTS, resolveTypingMarkIds, TEXT_FONT_MARK } from '../boardFonts';

describe('шрифт нового текста', () => {
  it('добавляет 20 шрифтов к шрифту доски', () => {
    expect(BOARD_FONTS).toHaveLength(20);
    expect(new Set(BOARD_FONTS.map((font) => font.id)).size).toBe(20);
    expect(BOARD_FONTS.every((font) => font.label.length > 0 && font.family.includes(','))).toBe(
      true,
    );
  });

  it('не переписывает уже стоящие метки и ставит шрифт только на новый ввод', () => {
    const written = [{ type: 'bold' }, { type: TEXT_FONT_MARK, font: 'arial' }, { type: 'italic' }];

    expect(resolveTypingMarkIds(written, 'times')).toEqual([
      { type: 'bold' },
      { type: 'italic' },
      { type: TEXT_FONT_MARK, font: 'times' },
    ]);
    expect(resolveTypingMarkIds(written, BOARD_FONT)).toEqual([
      { type: 'bold' },
      { type: 'italic' },
    ]);
  });

  it('подключает файлы шрифтов из папки, а не с сервера Google', () => {
    const css = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../fonts/board-typing-fonts.css'),
      'utf8',
    );
    expect(css).toContain("font-family: 'Tinos'");
    expect(css).toContain("font-family: 'JetBrains Mono'");
    expect(css).toContain("font-family: 'Merriweather'");
    expect(css).toContain('url(./files/');
    expect(css).not.toContain('fonts.googleapis.com');
    expect(css).not.toContain('fonts.gstatic.com');
  });
});
