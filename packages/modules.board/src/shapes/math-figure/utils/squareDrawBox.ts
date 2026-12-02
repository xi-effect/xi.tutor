import { draggedBox, type DragPoint } from '../../geo/draggedBox';

export type DrawnBox = { x: number; y: number; w: number; h: number };

/** Квадрат от точки нажатия. Клик без протягивания ставит размер по умолчанию. */
export function squareDrawBox(
  start: DragPoint,
  current: DragPoint,
  defaults: { w: number; h: number },
  minSize: number,
  clickThreshold: number,
): DrawnBox {
  const dragW = Math.abs(current.x - start.x);
  const dragH = Math.abs(current.y - start.y);
  const isClick = dragW < clickThreshold && dragH < clickThreshold;

  if (isClick) {
    const side = Math.max(defaults.w, defaults.h);
    return {
      x: start.x - side / 2,
      y: start.y - side / 2,
      w: side,
      h: side,
    };
  }

  const box = draggedBox(start, current, true);
  const side = Math.max(minSize, box.w, box.h);
  return {
    w: side,
    h: side,
    x: current.x >= start.x ? start.x : start.x - side,
    y: current.y >= start.y ? start.y : start.y - side,
  };
}
