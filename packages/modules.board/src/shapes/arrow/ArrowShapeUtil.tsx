import {
  ArrowShapeUtil as ArrowShapeUtilDraw,
  type DrArrowShape,
  type DrShapeUtilCanBindOpts,
  type SvgExportContext,
} from '@ibodr/draw';
import { resolveLodStyle } from '../../utils/resolveLodStyle';
import { getHighlightInkVars } from '../text/highlightStyle';
import { getBendForNextArrow } from './arrowLineShape';

/** Здесь важна точка внутри объекта: формула на странице учебника, деталь рисунка, точка графика. */
const POINT_INSIDE_TYPES = new Set([
  'image',
  'pdf',
  'presentation',
  'math-figure',
  'coordinate-axes',
]);

/**
 * Клик по ссылке внутри лейбла стрелки не должен открывать её — переход доступен только
 * через LinkHoverPreview (см. useLinkHoverPreview).
 */
const BaseArrowShapeUtil = ArrowShapeUtilDraw.configure({
  openLinksOnClick: false,
  connectorMode: true,
  canPointInside: (_editor, target) => POINT_INSIDE_TYPES.has(target.type),
  getBendForNewArrow: getBendForNextArrow,
});

export class ArrowShapeUtil extends BaseArrowShapeUtil {
  override getLodStyle(shape: DrArrowShape) {
    return resolveLodStyle(super.getLodStyle(shape));
  }

  override component(shape: DrArrowShape) {
    return (
      <div style={{ display: 'contents', ...getHighlightInkVars(shape.props.labelColor) }}>
        {super.component(shape)}
      </div>
    );
  }

  override toSvg(shape: DrArrowShape, ctx: SvgExportContext) {
    return <g style={getHighlightInkVars(shape.props.labelColor)}>{super.toSvg(shape, ctx)}</g>;
  }

  // Фрейм — это область доски, а не элемент схемы. Иначе стрелки внутри него цеплялись бы к нему.
  override canBind(opts: DrShapeUtilCanBindOpts<DrArrowShape>) {
    return opts.toShape.type !== 'frame' && super.canBind(opts);
  }

  // Обводка выделения не рисуется у заблокированных фигур, а рамку стрелка прячет.
  // Без рамки выбранную заблокированную стрелку не видно и нечем разблокировать.
  override hideSelectionBoundsFg(shape: DrArrowShape) {
    if (shape.isLocked) return false;
    return super.hideSelectionBoundsFg(shape);
  }

  override hideSelectionBoundsBg(shape: DrArrowShape) {
    if (shape.isLocked) return false;
    return super.hideSelectionBoundsBg(shape);
  }
}
