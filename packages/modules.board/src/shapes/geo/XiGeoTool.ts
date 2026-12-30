import {
  createShapeId,
  DefaultColorStyle,
  DefaultFillStyle,
  DefaultSizeStyle,
  GeoShapeGeoStyle,
  flowchartGeoTypeDefinitions,
  getGeoTypeDefinition,
  StateNode,
  DrShapeId,
  VecLike,
} from '@ibodr/draw';
import { BorderColorStyle } from '../shapeStyles';
import { draggedBox, REGULAR_HEXAGON_ASPECT } from './draggedBox';
import { getGeoDrawIntent } from './geoDrawIntent';
import { completeCreatedShape } from '../../tools';

/** Порог «клик без протягивания» — ниже считаем, что пользователь не задавал размер. */
const CLICK_DRAG_THRESHOLD = 4;

/** Минимальный размер при протягивании (как в @ibodr/draw: Math.max(1, …)). */
const MIN_DRAG_SIZE = 1;

const DEFAULT_CLICK_SIZE = { w: 100, h: 100 };
const LOCK_ASPECT_META_KEY = 'lockAspect';

export class XiGeoTool extends StateNode {
  static override id = 'xi-geo';
  static override isLockable = true;

  private currentShapeId: DrShapeId | null = null;
  private startPoint: VecLike | null = null;

  override onPointerDown() {
    const currentPagePoint = this.editor.inputs.getCurrentPagePoint();
    this.currentShapeId = createShapeId();
    this.startPoint = {
      x: currentPagePoint.x,
      y: currentPagePoint.y,
    };

    this.editor.markHistoryStoppingPoint(`creating_xi_geo:${this.currentShapeId}`);

    const geo = this.editor.getStyleForNextShape(GeoShapeGeoStyle);
    const color = this.editor.getStyleForNextShape(DefaultColorStyle);
    const borderColor = this.editor.getStyleForNextShape(BorderColorStyle);
    const fill = this.editor.getStyleForNextShape(DefaultFillStyle);
    const size = this.editor.getStyleForNextShape(DefaultSizeStyle);

    this.editor.createShape({
      id: this.currentShapeId,
      type: 'xi-geo',
      x: this.startPoint.x,
      y: this.startPoint.y,
      meta: getGeoDrawIntent().lockAspect ? { [LOCK_ASPECT_META_KEY]: true } : {},
      props: {
        w: 0,
        h: 0,
        fill,
        geo,
        color,
        borderColor,
        size,
      },
    });
  }

  override onPointerMove() {
    if (!this.currentShapeId || !this.startPoint) return;

    const currentPoint = this.editor.inputs.getCurrentPagePoint();
    const box = draggedBox(this.startPoint, currentPoint, this.lockedAspectRatio() ?? false);

    this.editor.updateShape({
      id: this.currentShapeId,
      type: 'xi-geo',
      x: box.x,
      y: box.y,
      props: {
        w: box.w,
        h: box.h,
      },
    });
  }

  override onPointerUp() {
    if (!this.currentShapeId || !this.startPoint) return;

    const currentPoint = this.editor.inputs.getCurrentPagePoint();
    const dragW = Math.abs(currentPoint.x - this.startPoint.x);
    const dragH = Math.abs(currentPoint.y - this.startPoint.y);
    const shapeId = this.currentShapeId;

    const shape = this.editor.getShape(shapeId);
    if (!shape || !this.editor.isShapeOfType(shape, 'xi-geo')) {
      this.currentShapeId = null;
      this.startPoint = null;
      return;
    }

    const def = getGeoTypeDefinition(shape.props.geo, flowchartGeoTypeDefinitions);
    const intent = getGeoDrawIntent();
    const intentSize = intent.geo === shape.props.geo ? intent.clickSize : undefined;
    const defaultSize = intentSize ?? def?.defaultSize ?? DEFAULT_CLICK_SIZE;
    const isClick = dragW < CLICK_DRAG_THRESHOLD && dragH < CLICK_DRAG_THRESHOLD;
    const ratio = this.lockedAspectRatio();

    const box = isClick
      ? this.clickedBox(defaultSize, ratio)
      : draggedBox(this.startPoint, currentPoint, ratio ?? false);

    const w = isClick ? box.w : Math.max(MIN_DRAG_SIZE, box.w);
    const h = isClick ? box.h : Math.max(MIN_DRAG_SIZE, box.h);

    this.editor.updateShape({
      id: shapeId,
      type: 'xi-geo',
      x: box.x,
      y: box.y,
      props: { w, h },
    });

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

  /**
   * null — свободные пропорции, 1 — квадрат и окружность,
   * для шестиугольника с Shift — отношение правильной фигуры.
   */
  private lockedAspectRatio(): number | null {
    if (!getGeoDrawIntent().lockAspect && !this.editor.inputs.getShiftKey()) return null;

    const shape = this.currentShapeId ? this.editor.getShape(this.currentShapeId) : null;
    const geo =
      shape && this.editor.isShapeOfType(shape, 'xi-geo')
        ? shape.props.geo
        : this.editor.getStyleForNextShape(GeoShapeGeoStyle);

    return geo === 'hexagon' ? REGULAR_HEXAGON_ASPECT : 1;
  }

  private clickedBox(defaultSize: { w: number; h: number }, ratio: number | null) {
    const w = ratio == null ? defaultSize.w : Math.max(defaultSize.w, defaultSize.h) * ratio;
    const h = ratio == null ? defaultSize.h : Math.max(defaultSize.w, defaultSize.h);

    return {
      w,
      h,
      x: this.startPoint!.x - w / 2,
      y: this.startPoint!.y - h / 2,
    };
  }
}
