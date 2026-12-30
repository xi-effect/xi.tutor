import type { TGeoShape } from '../../types';

type Size = { w: number; h: number };

/** Размеры фигур в схемах. Фигура, созданная из общего набора, остаётся квадратной. */
const DIAGRAM_SIZES: Partial<Record<TGeoShape, Size>> = {
  rectangle: { w: 160, h: 90 },
  'rounded-rectangle': { w: 160, h: 90 },
  diamond: { w: 160, h: 120 },
  oval: { w: 160, h: 80 },
  rhombus: { w: 170, h: 90 },
  'rhombus-2': { w: 170, h: 90 },
  hexagon: { w: 160, h: 100 },
  trapezoid: { w: 160, h: 90 },
  cylinder: { w: 120, h: 130 },
  document: { w: 160, h: 110 },
  subprocess: { w: 160, h: 90 },
  'manual-operation': { w: 160, h: 90 },
};

const DEFAULT_SIZE: Size = { w: 110, h: 110 };

export function getDiagramSize(geo: TGeoShape): Size {
  return DIAGRAM_SIZES[geo] ?? DEFAULT_SIZE;
}
