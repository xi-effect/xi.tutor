import { getPolygonVertices } from '@ibodr/editor';
import { describe, expect, it } from 'vitest';
import { draggedBox, REGULAR_HEXAGON_ASPECT } from '../draggedBox';

function sideLengths(w: number, h: number) {
  const points = getPolygonVertices(w, h, 6);
  return points.map((point, index) => {
    const next = points[(index + 1) % points.length]!;
    return Math.hypot(point.x - next.x, point.y - next.y);
  });
}

/** Расстояние от центра бокса до каждой стороны: у вписанной окружности они равны. */
function apothems(w: number, h: number) {
  const points = getPolygonVertices(w, h, 6);
  const cx = w / 2;
  const cy = h / 2;
  return points.map((point, index) => {
    const next = points[(index + 1) % points.length]!;
    const dx = next.x - point.x;
    const dy = next.y - point.y;
    return Math.abs((cy - point.y) * dx - (cx - point.x) * dy) / Math.hypot(dx, dy);
  });
}

describe('draggedBox', () => {
  it('сохраняет направление протягивания', () => {
    expect(draggedBox({ x: 10, y: 20 }, { x: 40, y: 50 }, false)).toEqual({
      x: 10,
      y: 20,
      w: 30,
      h: 30,
    });
    expect(draggedBox({ x: 10, y: 20 }, { x: 0, y: 5 }, false)).toEqual({
      x: 0,
      y: 5,
      w: 10,
      h: 15,
    });
  });

  it('при фиксации пропорций делает стороны равными', () => {
    expect(draggedBox({ x: 0, y: 0 }, { x: 40, y: 10 }, true)).toEqual({
      x: 0,
      y: 0,
      w: 40,
      h: 40,
    });
  });

  it('с отношением правильного шестиугольника оставляет равные стороны и вписанную окружность', () => {
    const wide = draggedBox({ x: 0, y: 0 }, { x: 173.205, y: 40 }, REGULAR_HEXAGON_ASPECT);
    const tall = draggedBox({ x: 0, y: 0 }, { x: 10, y: 200 }, REGULAR_HEXAGON_ASPECT);

    for (const box of [wide, tall]) {
      expect(box.w / box.h).toBeCloseTo(REGULAR_HEXAGON_ASPECT, 5);
      const lengths = sideLengths(box.w, box.h);
      for (const length of lengths) expect(length).toBeCloseTo(lengths[0]!, 4);
      const radii = apothems(box.w, box.h);
      for (const radius of radii) expect(radius).toBeCloseTo(radii[0]!, 4);
    }

    expect(wide).toMatchObject({ x: 0, y: 0, w: 173.205 });
    expect(tall.h).toBe(200);
    expect(tall.w).toBeCloseTo(200 * REGULAR_HEXAGON_ASPECT, 5);
  });
});
