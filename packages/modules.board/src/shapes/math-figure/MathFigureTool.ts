import {
  createShapeId,
  DefaultColorStyle,
  DefaultSizeStyle,
  StateNode,
  DrShapeId,
  VecLike,
} from '@ibodr/draw';
import { draggedBox } from '../geo/draggedBox';
import { MathFigureKindStyle } from '../shapeStyles';
import { getMathFigureDefaultProps } from './MathFigureShape';
import {
  isMathFigureKind,
  kindLocksSquareBounds,
  MATH_FIGURE_DEFAULT_SIZE,
  MATH_FIGURE_MIN_SIZE,
  type MathFigureKind,
} from './utils/kinds';
import { squareDrawBox } from './utils/squareDrawBox';
import { completeCreatedShape } from '../../tools';

const CLICK_DRAG_THRESHOLD = 4;

export class MathFigureTool extends StateNode {
  static override id = 'math-figure';
  static override isLockable = true;

  private currentShapeId: DrShapeId | null = null;
  private startPoint: VecLike | null = null;
  private kind: MathFigureKind = 'cube';

  override onEnter() {
    this.editor.setCursor({ type: 'cross', rotation: 0 });
  }

  override onPointerDown() {
    this.currentShapeId = createShapeId();
    this.startPoint = {
      x: this.editor.inputs.currentPagePoint.x,
      y: this.editor.inputs.currentPagePoint.y,
    };

    this.editor.markHistoryStoppingPoint(`creating_math_figure:${this.currentShapeId}`);

    const kindValue = this.editor.getStyleForNextShape(MathFigureKindStyle);
    const kind = isMathFigureKind(kindValue) ? kindValue : 'cube';
    this.kind = kind;
    const color = this.editor.getStyleForNextShape(DefaultColorStyle);
    const size = this.editor.getStyleForNextShape(DefaultSizeStyle);

    this.editor.createShape({
      id: this.currentShapeId,
      type: 'math-figure',
      x: this.startPoint.x,
      y: this.startPoint.y,
      props: {
        ...getMathFigureDefaultProps(kind),
        w: 0,
        h: 0,
        color,
        size,
      },
    });
  }

  override onPointerMove() {
    if (!this.currentShapeId || !this.startPoint) return;

    const currentPoint = this.editor.inputs.currentPagePoint;
    if (kindLocksSquareBounds(this.kind)) {
      const box = draggedBox(this.startPoint, currentPoint, true);
      this.editor.updateShape({
        id: this.currentShapeId,
        type: 'math-figure',
        x: box.x,
        y: box.y,
        props: { w: box.w, h: box.h },
      });
      return;
    }

    const width = Math.abs(currentPoint.x - this.startPoint.x);
    const height = Math.abs(currentPoint.y - this.startPoint.y);
    const x = Math.min(currentPoint.x, this.startPoint.x);
    const y = Math.min(currentPoint.y, this.startPoint.y);

    this.editor.updateShape({
      id: this.currentShapeId,
      type: 'math-figure',
      x,
      y,
      props: { w: width, h: height },
    });
  }

  override onPointerUp() {
    if (!this.currentShapeId || !this.startPoint) return;

    const currentPoint = this.editor.inputs.currentPagePoint;
    const dragW = Math.abs(currentPoint.x - this.startPoint.x);
    const dragH = Math.abs(currentPoint.y - this.startPoint.y);

    const shape = this.editor.getShape(this.currentShapeId);
    if (!shape || !this.editor.isShapeOfType(shape, 'math-figure')) {
      this.currentShapeId = null;
      this.startPoint = null;
      return;
    }

    const defaults = MATH_FIGURE_DEFAULT_SIZE[shape.props.kind];
    if (kindLocksSquareBounds(shape.props.kind)) {
      const box = squareDrawBox(
        this.startPoint,
        currentPoint,
        defaults,
        MATH_FIGURE_MIN_SIZE,
        CLICK_DRAG_THRESHOLD,
      );
      this.editor.updateShape({
        id: this.currentShapeId,
        type: 'math-figure',
        x: box.x,
        y: box.y,
        props: { w: box.w, h: box.h },
      });

      const shapeId = this.currentShapeId;
      this.currentShapeId = null;
      this.startPoint = null;
      completeCreatedShape(this.editor, shapeId);
      return;
    }

    const isClick = dragW < CLICK_DRAG_THRESHOLD && dragH < CLICK_DRAG_THRESHOLD;
    const w = isClick ? defaults.w : Math.max(MATH_FIGURE_MIN_SIZE, dragW);
    const h = isClick ? defaults.h : Math.max(MATH_FIGURE_MIN_SIZE, dragH);
    const x = isClick ? this.startPoint.x - w / 2 : Math.min(currentPoint.x, this.startPoint.x);
    const y = isClick ? this.startPoint.y - h / 2 : Math.min(currentPoint.y, this.startPoint.y);

    this.editor.updateShape({
      id: this.currentShapeId,
      type: 'math-figure',
      x,
      y,
      props: { w, h },
    });

    const shapeId = this.currentShapeId;
    this.currentShapeId = null;
    this.startPoint = null;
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
    const hasPendingGesture = Boolean(this.currentShapeId);
    if (this.currentShapeId) {
      this.editor.deleteShape(this.currentShapeId);
    }
    this.currentShapeId = null;
    this.startPoint = null;
    if (!hasPendingGesture) this.editor.setCurrentTool('select');
  }
}
