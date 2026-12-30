import { createElement } from 'react';
import { NoteShapeUtil, type DrNoteShape, type SvgExportContext } from '@ibodr/draw';
import { resolveLodStyle } from '../../utils/resolveLodStyle';
import { getHighlightInkVars } from '../text/highlightStyle';
import { StickerShapeComponent } from './StickerShapeComponent';
import { applyStickerFontMetrics } from './stickerTextStyle';

const BaseNoteShapeUtil = NoteShapeUtil.configure({
  resizeMode: 'scale',
});

export class StickerShapeUtil extends BaseNoteShapeUtil {
  override component(shape: DrNoteShape) {
    return createElement(
      'div',
      { style: { display: 'contents', ...getHighlightInkVars(shape.props.labelColor) } },
      createElement(StickerShapeComponent, { util: this, shape }),
    );
  }

  override toSvg(shape: DrNoteShape, ctx: SvgExportContext) {
    return createElement(
      'g',
      { style: getHighlightInkVars(shape.props.labelColor) },
      super.toSvg(shape, ctx),
    );
  }

  override getLodStyle(shape: DrNoteShape) {
    return resolveLodStyle(super.getLodStyle(shape));
  }

  override onBeforeCreate(next: DrNoteShape) {
    const created = (super.onBeforeCreate(next) ?? next) as DrNoteShape;
    return (applyStickerFontMetrics(this.editor, created) ?? created) as ReturnType<
      NoteShapeUtil['onBeforeCreate']
    >;
  }

  override onBeforeUpdate(prev: DrNoteShape, next: DrNoteShape) {
    const fromSuper = super.onBeforeUpdate(prev, next) as DrNoteShape | undefined;
    const base = (fromSuper ?? next) as DrNoteShape;
    const fitted = applyStickerFontMetrics(this.editor, base);
    return (fitted ?? fromSuper) as ReturnType<NoteShapeUtil['onBeforeUpdate']>;
  }
}
