import { createShapeId, DefaultSizeStyle, StateNode } from '@ibodr/draw';
import { BASE_CARD_HEIGHT, BASE_CARD_WIDTH, EMPTY_RICH_TEXT } from './consts';
import { startLabelEditing } from '../labels/startLabelEditing';
import { FlipCardBackColorStyle, FlipCardFrontColorStyle } from '../shapeStyles';
import { completeCreatedShape } from '../../tools';

export class FlipCardTool extends StateNode {
  static override id = 'flip-card';
  static override isLockable = true;

  override onEnter() {
    this.editor.setCursor({ type: 'cross', rotation: 0 });
  }

  override onPointerDown() {
    const { x, y } = this.editor.inputs.currentPagePoint;
    const size = this.editor.getStyleForNextShape(DefaultSizeStyle);
    const id = createShapeId();

    this.editor.markHistoryStoppingPoint(`creating_flip_card:${id}`);
    this.editor.createShape({
      id,
      type: 'flip-card',
      x: x - BASE_CARD_WIDTH / 2,
      y: y - BASE_CARD_HEIGHT / 2,
      props: {
        w: BASE_CARD_WIDTH,
        h: BASE_CARD_HEIGHT,
        richText: EMPTY_RICH_TEXT,
        frontRichText: EMPTY_RICH_TEXT,
        backRichText: EMPTY_RICH_TEXT,
        isFlipped: false,
        frontColor: FlipCardFrontColorStyle.defaultValue,
        backColor: FlipCardBackColorStyle.defaultValue,
        size,
      },
    });

    if (!this.editor.getShape(id)) return;

    const repeating = this.editor.getInstanceState().isToolLocked;
    completeCreatedShape(this.editor, id);
    if (!repeating) startLabelEditing(this.editor, id);
  }

  override onCancel() {
    this.editor.setCurrentTool('select');
  }
}
