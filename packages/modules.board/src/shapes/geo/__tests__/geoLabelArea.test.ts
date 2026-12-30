import { describe, expect, it } from 'vitest';
import { getGeoLabelArea } from '../geoLabelArea';

const GEOS = [
  ...['rectangle', 'diamond', 'ellipse', 'oval', 'triangle', 'rhombus', 'trapezoid', 'hexagon'],
  ...['rounded-rectangle', 'cylinder', 'document', 'subprocess', 'manual-operation'],
];

describe('getGeoLabelArea', () => {
  it.each(GEOS)('область текста внутри фигуры: %s', (geo) => {
    for (const [w, h] of [
      [160, 90],
      [60, 200],
    ]) {
      const area = getGeoLabelArea(geo, w, h);
      expect(area.w).toBeGreaterThan(0);
      expect(area.h).toBeGreaterThan(0);
      expect(area.x).toBeGreaterThanOrEqual(0);
      expect(area.y).toBeGreaterThanOrEqual(0);
      expect(area.x + area.w).toBeLessThanOrEqual(w);
      expect(area.y + area.h).toBeLessThanOrEqual(h);
    }
  });

  it('углы текста не выходят за стороны ромба и треугольника', () => {
    const diamond = getGeoLabelArea('diamond', 100, 100);
    expect(diamond.w + diamond.h).toBeLessThanOrEqual(100);
    const triangle = getGeoLabelArea('triangle', 100, 100);
    // На высоте y ширина треугольника равна y
    expect(triangle.w).toBeLessThanOrEqual(triangle.y);
  });
});
