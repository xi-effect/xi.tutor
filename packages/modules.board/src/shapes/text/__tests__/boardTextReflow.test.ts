import { describe, expect, it } from 'vitest';
import { inspectTypingFonts, primaryFontFamily } from '../boardTextReflow';

describe('пересчёт ширины после смены шрифта', () => {
  it('берёт первое семейство из стека', () => {
    expect(primaryFontFamily('"Playfair Display", Georgia, serif')).toBe('Playfair Display');
    expect(primaryFontFamily('Merriweather, Georgia, serif')).toBe('Merriweather');
  });

  it('находит шрифт выделенного текста и не считает шрифт доски', () => {
    expect(
      inspectTypingFonts({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'ЫВЫВа',
                marks: [{ type: 'textFont', attrs: { font: 'merriweather' } }, { type: 'bold' }],
              },
            ],
          },
        ],
      }),
    ).toEqual({
      families: ['Merriweather'],
      text: 'ЫВЫВа',
      bold: true,
      italic: false,
    });

    expect(
      inspectTypingFonts({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'абв' }] }],
      }),
    ).toBeNull();
  });
});
