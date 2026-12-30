import {
  ConnectionPointsOverlayUtil,
  type DrAnyOverlayUtilConstructor,
  type DrArrowShape,
  type DrShape,
} from '@ibodr/draw';
import { EMPTY_RICH_TEXT } from '../flipCard/consts';

const CONNECTABLE_TYPES = new Set(['xi-geo', 'xi-polygon', 'geo', 'note', 'text', 'flip-card']);

export function isConnectableShape(shape: DrShape): boolean {
  return CONNECTABLE_TYPES.has(shape.type);
}

/** Содержимое, которое есть только у фигур доски. Подписи обычных фигур очищает сам редактор. */
const EMPTY_CONTENT: Record<string, object> = {
  'xi-geo': { text: '' },
  'flip-card': {
    richText: EMPTY_RICH_TEXT,
    frontRichText: EMPTY_RICH_TEXT,
    backRichText: EMPTY_RICH_TEXT,
    frontImageAssetId: null,
    backImageAssetId: null,
    isFlipped: false,
  },
};

/** Новый объект повторяет вид исходного, но не его содержимое и служебные метки. */
export function getConnectedCloneOverrides(source: DrShape) {
  const { lockAspect } = source.meta as { lockAspect?: boolean };
  return {
    meta: lockAspect ? { lockAspect } : {},
    props: EMPTY_CONTENT[source.type] ?? {},
  };
}

/** Вид первой стрелки объекта. Следующие повторяют последнюю стрелку, которая у него уже есть. */
function getConnectedArrowProps(source: DrShape): Partial<DrArrowShape['props']> {
  const { borderColor } = source.props as { borderColor?: string };
  const hasVisibleBorder = borderColor && borderColor !== 'none' && borderColor !== 'white';
  return {
    kind: 'elbow',
    arrowheadStart: 'none',
    arrowheadEnd: 'arrow',
    // Следующий цвет и стиль в редакторе относятся к фигурам и карандашу
    color: (hasVisibleBorder ? borderColor : 'black') as DrArrowShape['props']['color'],
    labelColor: 'black',
    fill: 'none',
    dash: 'solid',
    size: 'm',
  };
}

export const boardOverlayUtils: DrAnyOverlayUtilConstructor[] = [
  ConnectionPointsOverlayUtil.configure({
    isConnectable: (_editor, shape) => isConnectableShape(shape),
    getCloneOverrides: (_editor, source) => getConnectedCloneOverrides(source),
    getDefaultArrowProps: (_editor, source) => getConnectedArrowProps(source),
    onDropOnCanvas: 'choose',
  }),
];
