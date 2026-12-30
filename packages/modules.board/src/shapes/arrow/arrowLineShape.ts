import {
  ArrowShapeKindStyle,
  getArrowBindings,
  getArrowTerminalsInArrowSpace,
  Vec,
  type DrArrowShape,
  type Editor,
} from '@ibodr/draw';
import { create } from 'zustand';

export const LINE_SHAPES = ['straight', 'curved', 'elbow'] as const;

export type LineShapeId = (typeof LINE_SHAPES)[number];

/** Изгиб новой изогнутой линии как доля её длины. */
const CURVE_RATIO = 0.2;

/**
 * Прямая и изогнутая линии — один и тот же вид стрелки с разным изгибом, поэтому в стилях
 * редактора их не различить. Выбор для следующей линии живёт здесь и в документ не попадает.
 */
const useNextLineCurve = create<{ curved: boolean }>(() => ({ curved: false }));

export function getBendForNextArrow(): number {
  return useNextLineCurve.getState().curved ? CURVE_RATIO : 0;
}

export function getLineShape(props: Pick<DrArrowShape['props'], 'kind' | 'bend'>): LineShapeId {
  if (props.kind === 'elbow') return 'elbow';
  return Math.abs(props.bend) < 1 ? 'straight' : 'curved';
}

/** Форма линии, которую нарисует инструмент «Стрелка». */
export function useNextLineShape(kind: DrArrowShape['props']['kind']): LineShapeId {
  const curved = useNextLineCurve((state) => state.curved);
  if (kind === 'elbow') return 'elbow';
  return curved ? 'curved' : 'straight';
}

export function setNextLineShape(editor: Editor, lineShape: LineShapeId) {
  useNextLineCurve.setState({ curved: lineShape === 'curved' });
  editor.setStyleForNextShapes(ArrowShapeKindStyle, lineShape === 'elbow' ? 'elbow' : 'arc');
}

function getCurveBend(editor: Editor, arrow: DrArrowShape) {
  const { start, end } = getArrowTerminalsInArrowSpace(
    editor,
    arrow,
    getArrowBindings(editor, arrow),
  );
  return Vec.Dist(start, end) * CURVE_RATIO;
}

/** Меняет форму выделенных стрелок. Привязки, оформление и подпись остаются. */
export function applyLineShape(editor: Editor, lineShape: LineShapeId) {
  const arrows = editor
    .getSelectedShapes()
    .filter((shape): shape is DrArrowShape => shape.type === 'arrow')
    .filter((arrow) => getLineShape(arrow.props) !== lineShape);
  if (arrows.length === 0) return;

  editor.markHistoryStoppingPoint('arrow line shape');
  editor.updateShapes(
    arrows.map((arrow) => ({
      id: arrow.id,
      type: 'arrow' as const,
      props:
        lineShape === 'elbow'
          ? { kind: 'elbow' as const }
          : {
              kind: 'arc' as const,
              bend: lineShape === 'curved' ? getCurveBend(editor, arrow) : 0,
            },
    })),
  );
}
