export type DragPoint = { x: number; y: number };

export type DraggedBox = { x: number; y: number; w: number; h: number };

/**
 * Ширина/высота правильного шестиугольника с вершиной сверху.
 * Вершины geo рисуются на эллипсе и затем растягиваются на весь бокс,
 * поэтому равные стороны получаются только при w/h = √3/2, а не в квадрате.
 */
export const REGULAR_HEXAGON_ASPECT = Math.sqrt(3) / 2;

/**
 * Прямоугольник от точки нажатия.
 * lockAspect: false — свободный; true — квадрат; число — отношение ширины к высоте.
 * При фиксации короткая ось дорастает, чтобы курсор оставался на границе фигуры.
 */
export function draggedBox(
  start: DragPoint,
  current: DragPoint,
  lockAspect: boolean | number,
): DraggedBox {
  let width = Math.abs(current.x - start.x);
  let height = Math.abs(current.y - start.y);

  const ratio = lockAspect === true ? 1 : typeof lockAspect === 'number' ? lockAspect : null;

  if (ratio != null && ratio > 0) {
    width = Math.max(width, height * ratio);
    height = width / ratio;
  }

  return {
    x: current.x >= start.x ? start.x : start.x - width,
    y: current.y >= start.y ? start.y : start.y - height,
    w: width,
    h: height,
  };
}
