import { DrThemeColors, getColorValue, type DrColorStyle } from '@ibodr/draw';
import { TFill, TSize } from '../../types';
import { AUTO_LABEL_COLOR } from '../../utils/boardColors';

const SIZE_IN_PIXELS: Partial<Record<TSize, number>> = { xl: 20, l: 16, m: 10, s: 6, xs: 4 };

export const getFillColor = (colors: DrThemeColors, fill: TFill, color: DrColorStyle): string => {
  if (fill === 'solid') return getColorValue(colors, color, 'solid');
  if (fill === 'semi') return getColorValue(colors, color, 'semi');

  return 'transparent';
};

/** Полупрозрачная заливка светлая в обеих темах. */
const TEXT_ON_LIGHT = 'var(--xi-gray-100)';

type GeoTextProps = { labelColor: DrColorStyle; fill: TFill; color: DrColorStyle };

/** Выбранный цвет текста или контрастный к заливке, если цвет не выбирали. */
export const getGeoTextColor = (
  colors: DrThemeColors,
  { labelColor, fill, color }: GeoTextProps,
): string => {
  if (labelColor !== AUTO_LABEL_COLOR) return getColorValue(colors, labelColor, 'solid');
  if (fill === 'semi') return TEXT_ON_LIGHT;
  if (fill === 'solid') {
    // Чёрная заливка в тёмной теме становится белой, а noteText рассчитан на исходный цвет
    const isInverted =
      getColorValue(colors, color, 'solid') !== getColorValue(colors, color, 'noteFill');
    return isInverted ? TEXT_ON_LIGHT : getColorValue(colors, color, 'noteText');
  }
  return getColorValue(colors, labelColor, 'solid');
};

export const getSizeInPixels = (size: TSize): number => SIZE_IN_PIXELS[size] ?? 6;
