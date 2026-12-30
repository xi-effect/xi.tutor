import {
  ArrowShapeArrowheadEndStyle,
  ArrowShapeArrowheadStartStyle,
  DefaultDashStyle,
  type DrArrowShape,
  type Editor,
} from '@ibodr/draw';
import { EXTRA_LINE_STYLES } from '../../../../shapes/lineStyles/extendedLineStyles';
import { rememberArrowDash } from '../../../../utils/toolDash';

export const LINE_STYLES = [
  'solid',
  'dashed',
  'dotted',
  'sparse',
  'dash-dot',
  'wavy',
  'double',
] as const;

export type LineStyleId = (typeof LINE_STYLES)[number];

type DashValue = (typeof DefaultDashStyle)['values'][number];

const dashValues = DefaultDashStyle.values as readonly string[];

if (EXTRA_LINE_STYLES.some((style) => !dashValues.includes(style))) {
  throw new Error('Extended line styles were not registered on DefaultDashStyle');
}

/** В меню только те стили, которые текущая сборка умеет сохранить в dash. */
export const availableLineStyles = LINE_STYLES.filter((style) => dashValues.includes(style));

function asDash(style: LineStyleId): DashValue {
  return style as unknown as DashValue;
}

export function isLineStyleId(value: string): value is LineStyleId {
  return (LINE_STYLES as readonly string[]).includes(value);
}

type ArrowHeads = {
  arrowheadStart: string;
  arrowheadEnd: string;
  dash: string;
};

export function isPlainArrowLine(props: ArrowHeads) {
  return props.arrowheadStart === 'none' && props.arrowheadEnd === 'none';
}

/** Волнистая — только линия, без наконечников. */
export function isWavyLineStyle(style: string) {
  return style === 'wavy';
}

type ArrowHead = 'none' | 'arrow';

type ApplyStyleOptions = {
  asLine?: boolean;
  /** Панель инструмента задаёт только следующую линию и снимает выделение. */
  applyToSelection?: boolean;
};

/** Стрелка в панели инструмента: наконечники и сплошная линия. */
export function applyArrowHeads(
  editor: Editor,
  start: ArrowHead,
  end: ArrowHead,
  options?: Pick<ApplyStyleOptions, 'applyToSelection'>,
) {
  const applyToSelection = options?.applyToSelection !== false;

  editor.run(() => {
    editor.setCurrentTool('arrow');
    editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, start);
    editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, end);
    editor.setStyleForNextShapes(DefaultDashStyle, asDash('solid'));
    rememberArrowDash('solid');

    if (!applyToSelection) {
      editor.selectNone();
      return;
    }

    for (const shape of editor.getSelectedShapes()) {
      if (shape.type !== 'arrow') continue;
      editor.updateShape({
        id: shape.id,
        type: 'arrow',
        props: {
          dash: asDash('solid'),
          arrowheadStart: start,
          arrowheadEnd: end,
        },
      });
    }
  });
}

export function applyArrowLineStyle(
  editor: Editor,
  style: LineStyleId,
  options?: ApplyStyleOptions,
) {
  const asLine = options?.asLine || isWavyLineStyle(style);
  const applyToSelection = options?.applyToSelection !== false;

  editor.run(() => {
    editor.setStyleForNextShapes(DefaultDashStyle, asDash(style));
    rememberArrowDash(style);
    if (asLine) {
      editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, 'none');
      editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, 'none');
    }

    if (!applyToSelection) {
      editor.selectNone();
      return;
    }

    for (const shape of editor.getSelectedShapes()) {
      if (shape.type !== 'arrow') continue;
      const props = shape.props as ArrowHeads;
      if (isWavyLineStyle(style) && !options?.asLine && !isPlainArrowLine(props)) continue;
      if (style === 'double' && !asLine && !isPlainArrowLine(props)) continue;

      editor.updateShape({
        id: shape.id,
        type: 'arrow',
        props: asLine
          ? { dash: asDash(style), arrowheadStart: 'none', arrowheadEnd: 'none' }
          : { dash: asDash(style) },
      });
    }
  });
}

export const ARROW_HEADS = ['none', 'arrow', 'triangle', 'dot', 'diamond', 'bar'] as const;

export type ArrowHeadId = (typeof ARROW_HEADS)[number];

export type ArrowEnd = 'start' | 'end';

export function isArrowHeadId(value: string): value is ArrowHeadId {
  return (ARROW_HEADS as readonly string[]).includes(value);
}

function getSelectedArrows(editor: Editor) {
  return editor
    .getSelectedShapes()
    .filter((shape): shape is DrArrowShape => shape.type === 'arrow');
}

/** Наконечник одного конца у выделенных стрелок. */
export function setSelectedArrowHead(editor: Editor, end: ArrowEnd, head: ArrowHeadId) {
  const key = end === 'start' ? 'arrowheadStart' : 'arrowheadEnd';
  const arrows = getSelectedArrows(editor).filter((arrow) => arrow.props[key] !== head);
  if (arrows.length === 0) return;

  editor.markHistoryStoppingPoint('arrow head');
  editor.updateShapes(
    arrows.map((arrow) => {
      const dash = String(arrow.props.dash);
      // Волнистая и двойная линии рисуются только без наконечников
      const needsSolid = head !== 'none' && (isWavyLineStyle(dash) || dash === 'double');
      return {
        id: arrow.id,
        type: 'arrow' as const,
        props: { [key]: head, ...(needsSolid ? { dash: asDash('solid') } : {}) },
      };
    }),
  );
}

/** Меняет направление: наконечники переходят на противоположные концы, привязки не трогаем. */
export function swapSelectedArrowHeads(editor: Editor) {
  const arrows = getSelectedArrows(editor).filter(
    ({ props }) => props.arrowheadStart !== props.arrowheadEnd,
  );
  if (arrows.length === 0) return;

  editor.markHistoryStoppingPoint('swap arrow direction');
  editor.updateShapes(
    arrows.map(({ id, props }) => ({
      id,
      type: 'arrow' as const,
      props: { arrowheadStart: props.arrowheadEnd, arrowheadEnd: props.arrowheadStart },
    })),
  );
}
