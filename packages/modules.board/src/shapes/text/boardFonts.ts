/** Шрифт фигуры на доске: метка не ставится, текст наследует draw/sans/serif/mono. */
export const BOARD_FONT = 'board';

export type BoardFont = {
  id: string;
  label: string;
  /** CSS font-family. Пустая строка — наследовать шрифт фигуры. */
  family: string;
  /**
   * Семейство, чьи файлы лежат в fonts/. Пустая строка значит, что отдельный
   * файл не качали: имя только просит системный шрифт, если он уже установлен.
   */
  google: string;
};

/**
 * 20 шрифтов сверх шрифта доски. У каждого есть кириллица.
 * Открытые файлы лежат в fonts/ и подключаются стилями доски.
 * Системное имя в начале стека используется, только если оно уже установлено.
 */
export const BOARD_FONTS: readonly BoardFont[] = [
  {
    id: 'times',
    label: 'Times New Roman',
    family: '"Times New Roman", Tinos, "Liberation Serif", serif',
    google: 'Tinos:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'georgia',
    label: 'Georgia',
    family: 'Georgia, "Noto Serif", "Liberation Serif", serif',
    google: 'Noto+Serif:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'palatino',
    label: 'Palatino',
    family: '"Palatino Linotype", Palatino, Literata, serif',
    google: 'Literata:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    family: 'Merriweather, Georgia, serif',
    google: 'Merriweather:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    family: '"Playfair Display", Georgia, serif',
    google: 'Playfair+Display:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'pt-serif',
    label: 'PT Serif',
    family: '"PT Serif", Georgia, serif',
    google: 'PT+Serif:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'arial',
    label: 'Arial',
    family: 'Arial, Arimo, "Liberation Sans", sans-serif',
    google: 'Arimo:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'verdana',
    label: 'Verdana',
    family: 'Verdana, Nunito, sans-serif',
    google: '',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    family: 'Roboto, Arial, sans-serif',
    google: 'Roboto:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'open-sans',
    label: 'Open Sans',
    family: '"Open Sans", Arial, sans-serif',
    google: 'Open+Sans:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    family: 'Montserrat, Arial, sans-serif',
    google: 'Montserrat:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'nunito',
    label: 'Nunito',
    family: 'Nunito, Verdana, sans-serif',
    google: 'Nunito:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'pt-sans',
    label: 'PT Sans',
    family: '"PT Sans", Arial, sans-serif',
    google: 'PT+Sans:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'rubik',
    label: 'Rubik',
    family: 'Rubik, Arial, sans-serif',
    google: 'Rubik:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'ubuntu',
    label: 'Ubuntu',
    family: 'Ubuntu, Tahoma, sans-serif',
    google: 'Ubuntu:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    family: 'Manrope, Arial, sans-serif',
    google: 'Manrope:wght@400;700',
  },
  {
    id: 'oswald',
    label: 'Oswald',
    family: 'Oswald, Impact, sans-serif',
    google: 'Oswald:wght@400;700',
  },
  {
    id: 'courier',
    label: 'Courier New',
    family: '"Courier New", Cousine, "Liberation Mono", monospace',
    google: 'Cousine:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    family: '"JetBrains Mono", "Courier New", monospace',
    google: 'JetBrains+Mono:ital,wght@0,400;0,700;1,400;1,700',
  },
  {
    id: 'comic',
    label: 'Comic Sans MS',
    family: '"Comic Sans MS", "Comic Sans", Comfortaa, cursive',
    google: 'Comfortaa:wght@400;700',
  },
];

export type BoardFontId = (typeof BOARD_FONTS)[number]['id'];
export type BoardTypingFontId = typeof BOARD_FONT | BoardFontId;

export const BOARD_FONT_OPTION: BoardFont = {
  id: BOARD_FONT,
  label: 'Шрифт доски',
  family: '',
  google: '',
};

const fontsById = new Map<string, BoardFont>(BOARD_FONTS.map((font) => [font.id, font]));

export function boardFontById(id: string): BoardFont | null {
  return fontsById.get(id) ?? null;
}

export function isBoardTypingFontId(id: string): id is BoardTypingFontId {
  return id === BOARD_FONT || fontsById.has(id);
}

export type TypingMarkRef = { type: string; font?: string | null };

export const TEXT_FONT_MARK = 'textFont';

/** Метки следующего ввода: шрифт доски снимает метку, выбранный шрифт ставит только её. */
export function resolveTypingMarkIds(
  marks: readonly TypingMarkRef[],
  fontId: string,
): TypingMarkRef[] {
  const withoutFont = marks.filter((mark) => mark.type !== TEXT_FONT_MARK);
  const font = boardFontById(fontId);
  if (!font) return withoutFont;
  return [...withoutFont, { type: TEXT_FONT_MARK, font: font.id }];
}
