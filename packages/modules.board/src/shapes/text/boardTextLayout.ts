import type { Editor } from '@ibodr/editor';
import {
  getDisplayValues,
  renderHtmlFromRichTextForMeasurement,
  type DrTextShape,
} from '@ibodr/draw';

/**
 * Запас к ширине строки с фиксированной шириной.
 * Хинтинг и округление до пикселя экрана расходятся на 1–2 px между устройствами,
 * и последнее слово уезжает на следующую строку. Запас одинаковый на всех клиентах.
 */
export const FIXED_TEXT_LINE_SLACK_PX = 4;

/**
 * Ширина, которую onResize записал из геометрии с уже добавленным запасом.
 * Вычитаем его обратно, иначе каждый жест за край увеличивает фигуру на запас.
 */
export function undoFixedTextSlack(resizedWidth: number, scaleX: number): number {
  const factor = Math.abs(scaleX);
  if (!Number.isFinite(resizedWidth) || !Number.isFinite(factor)) return resizedWidth;
  return Math.max(1, resizedWidth - FIXED_TEXT_LINE_SLACK_PX * factor);
}

export function fixedTextBox(
  measured: { width: number; height: number },
  heightAtSlackWidth: number,
): { width: number; height: number } {
  return {
    width: measured.width + FIXED_TEXT_LINE_SLACK_PX,
    height: heightAtSlackWidth > 0 ? heightAtSlackWidth : measured.height,
  };
}

type DisplayText = {
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  fontWeight?: string;
  fontStyle?: string;
};

/** Высота текста, если строка шире измеренной на запас. 0 — измерить не удалось. */
export function measureTextBlockHeight(
  editor: Editor,
  shape: DrTextShape,
  maxWidth: number,
): number {
  const util = editor.getShapeUtil(shape) as unknown as Parameters<typeof getDisplayValues>[0];
  const dv = getDisplayValues(util, shape) as DisplayText;
  if (!dv.fontFamily || !dv.fontSize || !dv.lineHeight || maxWidth <= 0) return 0;
  const html = renderHtmlFromRichTextForMeasurement(editor, shape.props.richText);
  const result = editor.textMeasure.measureHtml(html, {
    fontFamily: dv.fontFamily,
    fontSize: dv.fontSize,
    fontWeight: dv.fontWeight ?? 'normal',
    fontStyle: dv.fontStyle ?? 'normal',
    lineHeight: dv.lineHeight,
    padding: '0px',
    maxWidth,
  });
  if (!Number.isFinite(result.h) || result.h <= 0) return 0;
  return Math.max(dv.fontSize, result.h);
}
