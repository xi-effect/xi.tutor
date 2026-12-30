import { StateNode, createShapeId, DrShapeId, VecLike } from '@ibodr/draw';
import { EmojiStickerStyle } from '../shapeStyles';
import { completeCreatedShape } from '../../tools';

export class EmojiStickerTool extends StateNode {
  static override id = 'emoji-sticker';
  static override initial = 'idle';
  static override isLockable = true;

  private startPoint: VecLike | null = null;
  private createdShapeId: DrShapeId | null = null;

  override onPointerDown() {
    this.startPoint = {
      x: this.editor.inputs.currentPagePoint.x,
      y: this.editor.inputs.currentPagePoint.y,
    };
    const size = 120;
    const src = this.editor.getStyleForNextShape(EmojiStickerStyle);
    const id = createShapeId();

    this.editor.markHistoryStoppingPoint(`creating_emoji_sticker:${id}`);
    this.editor.createShape({
      id,
      type: 'emoji-sticker',
      x: this.startPoint.x - size / 2,
      y: this.startPoint.y - size / 2,
      props: { src },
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
