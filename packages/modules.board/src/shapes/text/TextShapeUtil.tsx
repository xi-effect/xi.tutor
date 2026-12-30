import {
  TextShapeUtil as TextShapeUtilDraw,
  type DrTextShape,
  type SvgExportContext,
} from '@ibodr/draw';
import type { DrResizeInfo } from '@ibodr/editor';
import { resolveLodStyle } from '../../utils/resolveLodStyle';
import { getHighlightInkVars } from './highlightStyle';
import {
  FIXED_TEXT_LINE_SLACK_PX,
  fixedTextBox,
  measureTextBlockHeight,
  undoFixedTextSlack,
} from './boardTextLayout';
import { queueTextFontReflow, typingFontSignature } from './boardTextReflow';

/**
 * Клик по ссылке внутри текстовой фигуры не должен открывать её — переход доступен только
 * через LinkHoverPreview (см. useLinkHoverPreview).
 */
const BaseTextShapeUtil = TextShapeUtilDraw.configure({ openLinksOnClick: false });

const slackHeightCache = new WeakMap<
  DrTextShape,
  { measuredWidth: number; measuredHeight: number; height: number }
>();

export class TextShapeUtil extends BaseTextShapeUtil {
  override getLodStyle(shape: DrTextShape) {
    return resolveLodStyle(super.getLodStyle(shape));
  }

  /**
   * Автоширина измеряется без переноса, но на экране строка всё равно
   * переносится, если глифы на этом устройстве чуть шире замера.
   * Фиксированная ширина получает одинаковый запас, чтобы слово не прыгало.
   */
  override getMinDimensions(shape: DrTextShape) {
    const measured = super.getMinDimensions(shape);
    if (shape.props.autoSize) return measured;

    const cached = slackHeightCache.get(shape);
    if (
      cached &&
      cached.measuredWidth === measured.width &&
      cached.measuredHeight === measured.height
    ) {
      return fixedTextBox(measured, cached.height);
    }

    const width = measured.width + FIXED_TEXT_LINE_SLACK_PX;
    const height = measureTextBlockHeight(this.editor, shape, width);
    const resolved = height > 0 ? height : measured.height;
    slackHeightCache.set(shape, {
      measuredWidth: measured.width,
      measuredHeight: measured.height,
      height: resolved,
    });
    return fixedTextBox(measured, resolved);
  }

  override component(shape: DrTextShape) {
    return (
      <div
        data-board-autosize={shape.props.autoSize ? 'true' : 'false'}
        style={{ display: 'contents', ...getHighlightInkVars(shape.props.color) }}
      >
        {super.component(shape)}
      </div>
    );
  }

  override toSvg(shape: DrTextShape, ctx: SvgExportContext) {
    return <g style={getHighlightInkVars(shape.props.color)}>{super.toSvg(shape, ctx)}</g>;
  }

  override onResize(shape: DrTextShape, info: DrResizeInfo<DrTextShape>) {
    const result = super.onResize(shape, info);
    if (!result || info.initialShape.props.autoSize) return result;
    if (!('props' in result) || result.props == null || !('w' in result.props)) return result;
    const width = result.props.w;
    if (typeof width !== 'number') return result;
    return {
      ...result,
      props: { ...result.props, w: undoFixedTextSlack(width, info.scaleX) },
    };
  }

  override onBeforeUpdate(prev: DrTextShape, next: DrTextShape) {
    const updated = super.onBeforeUpdate?.(prev, next);
    const shape = updated ?? next;
    if (typingFontSignature(prev.props.richText) !== typingFontSignature(shape.props.richText)) {
      queueTextFontReflow(this.editor, shape);
    }
    return updated;
  }
}
