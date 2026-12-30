import { flowchartGeoTypeDefinitions } from '@ibodr/draw';

type LabelArea = { x: number; y: number; w: number; h: number };

/** Ширина текста внутри фигур, которые были на доске до блок-схем. Менять нельзя: текст переразобьётся. */
const LABEL_WIDTH = 0.6;

/**
 * Какая доля высоты доступна тексту шириной 60%, чтобы его углы не выходили за контур.
 * Для ромба это 40%: сумма долей ширины и высоты вписанного прямоугольника равна единице.
 */
const LABEL_HEIGHT: Record<string, number> = {
  rectangle: 0.92,
  diamond: 0.4,
  ellipse: 0.8,
  oval: 0.8,
  rhombus: 0.7,
  'rhombus-2': 0.7,
  trapezoid: 0.7,
};

const DEFAULT_LABEL_HEIGHT = 0.6;

const flowchartDefinitions: Partial<
  Record<string, { getLabelArea(w: number, h: number): LabelArea }>
> = flowchartGeoTypeDefinitions;

/** Прямоугольник внутри фигуры, за который не должен выходить текст. */
export function getGeoLabelArea(geo: string, w: number, h: number): LabelArea {
  const definition = flowchartDefinitions[geo];
  if (definition) return definition.getLabelArea(w, h);

  const labelW = w * LABEL_WIDTH;
  if (geo === 'triangle') {
    // Прямоугольник шириной 60% помещается только в нижние 40% треугольника
    return { x: (w - labelW) / 2, y: h * 0.6, w: labelW, h: h * 0.38 };
  }

  const labelH = h * (LABEL_HEIGHT[geo] ?? DEFAULT_LABEL_HEIGHT);
  return { x: (w - labelW) / 2, y: (h - labelH) / 2, w: labelW, h: labelH };
}
