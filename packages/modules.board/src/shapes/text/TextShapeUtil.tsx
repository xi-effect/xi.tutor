import { TextShapeUtil as TextShapeUtilDraw, type DrTextShape } from '@ibodr/draw';
import { resolveLodStyle } from '../../utils/resolveLodStyle';
import { queueTextFontReflow, typingFontSignature } from './boardTextReflow';

/**
 * Клик по ссылке внутри текстовой фигуры не должен открывать её — переход доступен только
 * через LinkHoverPreview (см. useLinkHoverPreview).
 */
const BaseTextShapeUtil = TextShapeUtilDraw.configure({ openLinksOnClick: false });

export class TextShapeUtil extends BaseTextShapeUtil {
  override getLodStyle(shape: DrTextShape) {
    return resolveLodStyle(super.getLodStyle(shape));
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
