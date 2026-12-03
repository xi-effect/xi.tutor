import { Vec, type Editor } from '@ibodr/editor';
import {
  getDisplayValues,
  renderHtmlFromRichTextForMeasurement,
  type DrTextShape,
} from '@ibodr/draw';
import { boardFontById, TEXT_FONT_MARK } from './boardFonts';

export type TypingFontUse = {
  families: string[];
  text: string;
  bold: boolean;
  italic: boolean;
};

/** Первое семейство из CSS-стека: `"Playfair Display", Georgia, serif` → `Playfair Display`. */
export function primaryFontFamily(stack: string): string {
  const first = stack.split(',')[0]?.trim() ?? '';
  return first.replace(/^["']+|["']+$/g, '');
}

/** Шрифты, которые реально стоят на тексте. Шрифт доски сюда не попадает. */
export function inspectTypingFonts(richText: unknown): TypingFontUse | null {
  const families = new Set<string>();
  const acc = { text: '', bold: false, italic: false };
  walkRichText(richText, families, acc);
  if (families.size === 0 || acc.text.length === 0) return null;
  return { families: [...families], text: acc.text, bold: acc.bold, italic: acc.italic };
}

const reflowToken = new Map<string, number>();

/** Одинаковая строка — набор шрифтов не менялся, ширину заново не ждём. */
export function typingFontSignature(richText: unknown): string {
  const info = inspectTypingFonts(richText);
  if (!info) return '';
  return `${info.bold ? 'b' : ''}${info.italic ? 'i' : ''}:${info.families.join('|')}`;
}

/**
 * Пока файл шрифта ещё не догружен, измерение берёт запасной шрифт и оставляет
 * прежнюю ширину. Когда нужные глифы готовы, ширина пересчитывается и блок растёт,
 * а не переносит последнюю букву.
 */
export function queueTextFontReflow(editor: Editor, shape: DrTextShape): void {
  if (!shape.props.autoSize) return;
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  const info = inspectTypingFonts(shape.props.richText);
  if (!info) return;

  const token = (reflowToken.get(shape.id) ?? 0) + 1;
  reflowToken.set(shape.id, token);
  const shapeId = shape.id;

  void loadTypingFonts(info)
    .then(() => document.fonts.ready)
    .then(() => {
      if (reflowToken.get(shapeId) !== token || editor.isDisposed) return;
      requestAnimationFrame(() => {
        if (reflowToken.get(shapeId) !== token || editor.isDisposed) return;
        widenTextShape(editor, shapeId);
      });
    });
}

function widenTextShape(editor: Editor, shapeId: DrTextShape['id']): void {
  const shape = editor.getShape<DrTextShape>(shapeId);
  if (!shape || shape.type !== 'text' || !shape.props.autoSize) return;
  if (!inspectTypingFonts(shape.props.richText)) return;

  const width = measureAutoTextWidth(editor, shape);
  if (width == null) return;
  const scale = shape.props.scale || 1;
  const shown = editor.getShapeGeometry(shape).bounds.width / scale;
  if (Math.abs(width - shown) <= 1) return;

  const grow = (width - shown) * scale;
  let { x, y } = shape;
  const shift = alignShift(shape.props.textAlign, grow);
  if (shift !== 0) {
    const delta = new Vec(shift, 0);
    delta.rot(shape.rotation);
    x -= delta.x;
    y -= delta.y;
  }

  editor.run(
    () => {
      editor.updateShape({
        id: shape.id,
        type: shape.type,
        x,
        y,
        props: { w: width },
      });
    },
    { history: 'ignore' },
  );
}

function alignShift(align: string, grow: number): number {
  if (align === 'middle' || align === 'middle-legacy') return grow / 2;
  if (align === 'end' || align === 'end-legacy') return grow;
  return 0;
}

function measureAutoTextWidth(editor: Editor, shape: DrTextShape): number | null {
  const util = editor.getShapeUtil(shape) as unknown as Parameters<typeof getDisplayValues>[0];
  const dv = getDisplayValues(util, shape) as {
    fontFamily?: string;
    fontSize?: number;
    lineHeight?: number;
    fontWeight?: string;
    fontStyle?: string;
  };
  if (!dv.fontFamily || !dv.fontSize || !dv.lineHeight) return null;
  const html = renderHtmlFromRichTextForMeasurement(editor, shape.props.richText);
  const result = editor.textMeasure.measureHtml(html, {
    fontFamily: dv.fontFamily,
    fontSize: dv.fontSize,
    fontWeight: dv.fontWeight ?? 'normal',
    fontStyle: dv.fontStyle ?? 'normal',
    lineHeight: dv.lineHeight,
    padding: '0px',
    maxWidth: null,
  });
  if (!Number.isFinite(result.w) || result.w <= 0) return null;
  return Math.max(16, result.w + 1);
}

function loadTypingFonts(info: TypingFontUse): Promise<unknown> {
  const jobs: Promise<unknown>[] = [];
  for (const family of info.families) {
    const quoted = quoteFamily(family);
    const specs = [`400 16px ${quoted}`, `700 16px ${quoted}`];
    if (info.italic) specs.push(`italic 400 16px ${quoted}`, `italic 700 16px ${quoted}`);
    for (const spec of specs) {
      jobs.push(document.fonts.load(spec, info.text).catch(() => []));
    }
  }
  return Promise.all(jobs);
}

function quoteFamily(family: string): string {
  return `"${family.replace(/"/g, '')}"`;
}

function walkRichText(
  node: unknown,
  families: Set<string>,
  acc: { text: string; bold: boolean; italic: boolean },
): void {
  if (!node || typeof node !== 'object') return;
  const record = node as { text?: unknown; marks?: unknown; content?: unknown };
  if (typeof record.text === 'string') {
    acc.text += record.text;
    if (Array.isArray(record.marks)) {
      for (const mark of record.marks) {
        if (!mark || typeof mark !== 'object') continue;
        const typed = mark as { type?: unknown; attrs?: { font?: unknown } };
        if (typed.type === 'bold') acc.bold = true;
        if (typed.type === 'italic') acc.italic = true;
        if (typed.type !== TEXT_FONT_MARK || typeof typed.attrs?.font !== 'string') continue;
        const font = boardFontById(typed.attrs.font);
        const family = font ? primaryFontFamily(font.family) : '';
        if (family) families.add(family);
      }
    }
  }
  if (Array.isArray(record.content)) {
    for (const child of record.content) walkRichText(child, families, acc);
  }
}
