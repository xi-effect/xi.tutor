import type { Editor } from '@ibodr/draw';
import { describe, expect, it, vi } from 'vitest';
import { BOARD_DRAW_THEMES } from '../../../utils/boardDrawTheme';
import { BLACK_LABEL_COLOR } from '../../../utils/boardColors';
import { changeGeoType } from '../changeGeoType';
import { getGeoTextColor } from '../geoUtils';

const { light, dark } = BOARD_DRAW_THEMES.default.colors;
const DARK_TEXT = 'var(--xi-gray-100)';
const LIGHT_TEXT = 'var(--xi-gray-0)';

describe('цвет текста фигуры', () => {
  it('контрастен к заливке в обеих темах', () => {
    const auto = { labelColor: 'black' } as const;
    for (const colors of [light, dark]) {
      expect(getGeoTextColor(colors, { ...auto, fill: 'solid', color: 'blue' })).toBe(LIGHT_TEXT);
      expect(getGeoTextColor(colors, { ...auto, fill: 'solid', color: 'white' })).toBe(DARK_TEXT);
      expect(getGeoTextColor(colors, { ...auto, fill: 'semi', color: 'red' })).toBe(DARK_TEXT);
    }
    // Чёрная заливка в тёмной теме становится белой
    expect(getGeoTextColor(light, { ...auto, fill: 'solid', color: 'black' })).toBe(LIGHT_TEXT);
    expect(getGeoTextColor(dark, { ...auto, fill: 'solid', color: 'black' })).toBe(DARK_TEXT);
    // Без заливки фон — сама доска
    expect(getGeoTextColor(light, { ...auto, fill: 'none', color: 'blue' })).toBe(DARK_TEXT);
    expect(getGeoTextColor(dark, { ...auto, fill: 'none', color: 'blue' })).toBe(LIGHT_TEXT);
  });

  it('выбранный цвет от заливки не зависит', () => {
    for (const fill of ['none', 'semi', 'solid'] as const) {
      expect(getGeoTextColor(dark, { labelColor: 'red', fill, color: 'blue' })).toBe(
        'var(--xi-red-100)',
      );
      expect(getGeoTextColor(dark, { labelColor: BLACK_LABEL_COLOR, fill, color: 'blue' })).toBe(
        BLACK_LABEL_COLOR,
      );
    }
  });
});

describe('changeGeoType', () => {
  const change = (shape: object, option: Parameters<typeof changeGeoType>[1]) => {
    const updateShapes = vi.fn();
    const editor = {
      getSelectedShapes: () => [shape, { id: 'shape:note', type: 'note', props: {}, meta: {} }],
      markHistoryStoppingPoint: vi.fn(),
      updateShapes,
    } as unknown as Editor;
    changeGeoType(editor, option);
    return updateShapes.mock.calls[0]?.[0];
  };
  const shape = {
    id: 'shape:a',
    type: 'xi-geo',
    x: 10,
    y: 20,
    rotation: 0,
    meta: {},
    props: { geo: 'rectangle', w: 180, h: 80, growY: 15 },
  };

  it('меняет только контур фигур', () => {
    expect(change(shape, { geo: 'diamond' })).toEqual([
      {
        id: 'shape:a',
        type: 'xi-geo',
        meta: { lockAspect: false },
        props: { geo: 'diamond', growY: 0 },
      },
    ]);
  });

  it('окружность получает равные стороны и остаётся на том же месте', () => {
    const [update] = change(shape, { geo: 'ellipse', lockAspect: true });
    expect(update).toMatchObject({
      x: 40,
      y: 0,
      meta: { lockAspect: true },
      props: { w: 120, h: 120 },
    });
  });

  it('повторный выбор той же фигуры не создаёт шаг истории', () => {
    expect(change(shape, { geo: 'rectangle' })).toBeUndefined();
  });
});
