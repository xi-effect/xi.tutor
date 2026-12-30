import {
  Box,
  DefaultColorStyle,
  DefaultDashStyle,
  DefaultFillStyle,
  DefaultFontStyle,
  DefaultLabelColorStyle,
  DefaultSizeStyle,
  DefaultTextAlignStyle,
  DefaultVerticalAlignStyle,
  GeoShapeGeoStyle,
  GeoShapeUtil,
  RichTextSVG,
  T,
  flowchartGeoTypeDefinitions,
  getColorValue,
  getDisplayValues,
  getGeoShapePath,
  renderPlaintextFromRichText,
  type DrGeoShape,
  type SvgExportContext,
} from '@ibodr/draw';
import { resolveLodStyle } from '../../utils/resolveLodStyle';
import { BorderColorStyle } from '../shapeStyles';
import { getHighlightInkVars } from '../text/highlightStyle';
import { getGeoLabelArea } from './geoLabelArea';
import { getFillColor, getGeoTextColor, getSizeInPixels } from './geoUtils';
import { XiGeoComponent } from './XiGeoComponent';
import type { XiGeoShape } from './type';
import { xiGeoShapeMigrations } from './xiGeoShapeMigrations';

/** Замер и рост фигуры считаются тем же кеглем и в той же области, что рисует XiGeoComponent. */
const BaseGeoShapeUtil = GeoShapeUtil.configure({
  customGeoTypes: flowchartGeoTypeDefinitions,
  getLabelArea: (shape, w, h) => getGeoLabelArea(shape.props.geo, w, h),
  getCustomDisplayValues: (_editor, shape, theme, colorMode) => {
    const colors = theme.colors[colorMode];
    const { borderColor } = (shape as unknown as XiGeoShape).props;
    const hasBorder = borderColor !== 'none';
    return {
      strokeColor: hasBorder ? getColorValue(colors, borderColor, 'fill') : 'transparent',
      strokeWidth: hasBorder ? getSizeInPixels(shape.props.size) : 0,
      fillColor: getFillColor(colors, shape.props.fill, shape.props.color),
      labelColor: getGeoTextColor(colors, shape.props),
      labelFontSize: theme.fontSize,
      labelHorizontalAlign: 'center',
      labelVerticalAlign: 'middle',
    };
  },
});

// GeoShapeUtil типизирован как type 'geo'; runtime использует 'xi-geo'.
// @ts-expect-error кастомный geo-подтип с расширенными props
export class XiGeoShapeUtil extends BaseGeoShapeUtil {
  static override type = 'xi-geo' as const;

  static override migrations = xiGeoShapeMigrations;

  static override props = {
    geo: GeoShapeGeoStyle,
    w: T.number,
    h: T.number,
    richText: T.any,
    color: DefaultColorStyle,
    // Must accept the full palette (and hex) — boards already store non-black labels.
    labelColor: DefaultLabelColorStyle,
    fill: DefaultFillStyle,
    dash: DefaultDashStyle,
    size: DefaultSizeStyle,
    font: DefaultFontStyle,
    align: DefaultTextAlignStyle,
    verticalAlign: DefaultVerticalAlignStyle,
    growY: T.number,
    url: T.string,
    scale: T.number,
    borderColor: BorderColorStyle,
    text: T.string,
  };

  getDefaultProps() {
    const defaultProps = super.getDefaultProps();
    return {
      ...defaultProps,
      borderColor: 'black',
      text: '',
    };
  }

  override getLodStyle(shape: DrGeoShape) {
    return resolveLodStyle(super.getLodStyle(shape));
  }

  /** Квадрат и окружность из меню фигур сохраняют пропорции и без Shift. */
  override isAspectRatioLocked(shape: DrGeoShape) {
    return (shape.meta as { lockAspect?: boolean }).lockAspect === true;
  }

  /** Базовый класс пересчитывает рост под текст только при смене текста, а не контура. */
  override onBeforeUpdate(prev: DrGeoShape, next: DrGeoShape) {
    const updated = super.onBeforeUpdate(prev, next);
    if (updated || prev.props.geo === next.props.geo) return updated;

    // Другой шрифт в прежнем состоянии заставляет измерить текст заново
    const font = next.props.font === 'mono' ? 'draw' : 'mono';
    return super.onBeforeUpdate({ ...next, props: { ...next.props, font } }, next);
  }

  override component(shape: DrGeoShape) {
    return <XiGeoComponent shape={shape as unknown as XiGeoShape} />;
  }

  /** Базовый экспорт не знает про отдельный цвет обводки и область текста. */
  override toSvg(shape: DrGeoShape, ctx: SvgExportContext) {
    const { w, h, growY, geo, richText } = shape.props;
    const path = getGeoShapePath(shape, 0, flowchartGeoTypeDefinitions);
    const dv = getDisplayValues(this, shape, ctx.colorMode);

    return (
      <g style={getHighlightInkVars(shape.props.labelColor)}>
        <path d={path.toD({ onlyFilled: true })} fill={dv.fillColor} />
        {dv.strokeWidth > 0 && (
          <path
            d={path.toD()}
            fill="none"
            stroke={dv.strokeColor}
            strokeWidth={dv.strokeWidth}
            strokeLinejoin="round"
          />
        )}
        {renderPlaintextFromRichText(this.editor, richText).trim() !== '' && (
          <RichTextSVG
            fontSize={dv.labelFontSize}
            fontFamily={dv.labelFontFamily}
            lineHeight={dv.labelLineHeight}
            textAlign="center"
            verticalAlign="middle"
            labelColor={dv.labelColor}
            bounds={Box.From(getGeoLabelArea(geo, w, h + growY))}
            richText={richText}
            padding={0}
            showTextOutline={shape.props.fill === 'none'}
          />
        )}
      </g>
    );
  }
}
