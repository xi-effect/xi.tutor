import { StateNode, createShapeId, DrShapeId, VecLike } from '@ibodr/draw';
import { isAllowedEmoji } from '../../utils/allowedEmojis';
import { EmojiStyle } from '../shapeStyles';
import { completeCreatedShape } from '../../tools';

export class EmojiTool extends StateNode {
  static override id = 'emoji';
  static override initial = 'idle';
  static override isLockable = true;

  private startPoint: VecLike | null = null;
  private createdShapeId: DrShapeId | null = null;

  override onPointerDown() {
    this.startPoint = {
      x: this.editor.inputs.currentPagePoint.x,
      y: this.editor.inputs.currentPagePoint.y,
    };
    const size = 80;
    const nextEmoji = this.editor.getStyleForNextShape(EmojiStyle);
    const emoji = isAllowedEmoji(nextEmoji) ? nextEmoji : '😀';
    const id = createShapeId();

    this.editor.markHistoryStoppingPoint(`creating_emoji:${id}`);
    this.editor.createShape({
      id,
      type: 'emoji',
      x: this.startPoint.x - size / 2,
      y: this.startPoint.y - size / 2,
      props: {
        emoji,
      },
    });

    this.createdShapeId = this.editor.getShape(id) ? id : null;
  }

  override onPointerUp() {
    const shapeId = this.createdShapeId;
    this.createdShapeId = null;
    this.startPoint = null;
    if (!shapeId) return;
    completeCreatedShape(this.editor, shapeId);
  }

  override onCancel() {
    this.cancelPending();
  }

  override onInterrupt() {
    this.cancelPending();
  }

  override onComplete() {
    this.cancelPending();
  }

  private cancelPending() {
    const pendingId = this.createdShapeId;
    this.createdShapeId = null;
    this.startPoint = null;
    if (pendingId) {
      this.editor.deleteShape(pendingId);
      return;
    }
    this.editor.setCurrentTool('select');
  }
}
